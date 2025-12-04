import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import * as api from '../utils/api';
import { initializeSM2Card, migrateToSM2 } from '../utils/sm2Algorithm';
import './FlashcardManager.css';

function FlashcardManager({ onStartStudy, onBack }) {
  const [flashcards, setFlashcards] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [revealedCards, setRevealedCards] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState('');

  // Carregar flashcards da API
  useEffect(() => {
    const loadFlashcards = async () => {
      try {
        const data = await api.fetchFlashcards();
        // Migrar cards antigos para SM-2 se necessário
        const migratedCards = migrateToSM2(data);
        setFlashcards(migratedCards);
        // Se houve migração, salvar de volta
        if (migratedCards.length > 0 && migratedCards.some(card => card.eFactor === undefined)) {
          // Cards precisam ser migrados - atualizar no banco
          for (const card of migratedCards) {
            if (card.eFactor !== undefined) {
              await api.updateFlashcard(card.id, card);
            }
          }
        }
      } catch (error) {
        console.error('Error loading flashcards:', error);
      }
    };
    loadFlashcards();
  }, []);

  const handleAdd = async (flashcard) => {
    try {
      const newCard = initializeSM2Card({
        ...flashcard,
        difficulty: null, // Inicialmente sem dificuldade
      });
      // Converter nextReviewDate de string para Date se necessário
      if (newCard.nextReviewDate && typeof newCard.nextReviewDate === 'string') {
        newCard.nextReviewDate = new Date(newCard.nextReviewDate);
      }
      // Remover campos que não devem ser enviados
      const { id, ...cardData } = newCard;
      await api.createFlashcard(cardData);
      const data = await api.fetchFlashcards();
      setFlashcards(data);
      setShowAddForm(false);
    } catch (error) {
      console.error('Error adding flashcard:', error);
      toast.error('Erro ao adicionar flashcard: ' + (error.message || 'Erro desconhecido'));
    }
  };

  const handleEdit = (flashcard) => {
    setEditingCard(flashcard);
    setShowAddForm(true);
  };

  const handleUpdate = async (updatedCard) => {
    try {
      await api.updateFlashcard(updatedCard.id, updatedCard);
      const data = await api.fetchFlashcards();
      setFlashcards(data);
      setEditingCard(null);
      setShowAddForm(false);
    } catch (error) {
      console.error('Error updating flashcard:', error);
      toast.error('Erro ao atualizar flashcard');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Tem certeza que deseja excluir este flashcard?')) {
      try {
        await api.deleteFlashcard(id);
        const data = await api.fetchFlashcards();
        setFlashcards(data);
      } catch (error) {
        console.error('Error deleting flashcard:', error);
        toast.error('Erro ao deletar flashcard');
      }
    }
  };

  const handleStartStudy = () => {
    if (flashcards.length === 0) {
      toast.warning('Adicione flashcards antes de começar a estudar!');
      return;
    }
    onStartStudy(flashcards);
  };

  // Obter flashcards para revisar hoje (baseado no algoritmo SM-2)
  const getFlashcardsToReviewToday = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return flashcards.filter(card => {
      // Se não tem nextReviewDate, deve ser revisado
      if (!card.nextReviewDate) return true;
      
      const reviewDate = new Date(card.nextReviewDate);
      reviewDate.setHours(0, 0, 0, 0);
      
      // Card está devido se a data de revisão é hoje ou passou
      return reviewDate <= today;
    });
  };

  const flashcardsToReviewToday = getFlashcardsToReviewToday();

  // Obter flashcards para revisar esta semana (excluindo os de hoje)
  const getFlashcardsToReviewThisWeek = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Calcular o final da semana (domingo)
    const endOfWeek = new Date(today);
    const dayOfWeek = today.getDay(); // 0 = domingo, 6 = sábado
    const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
    endOfWeek.setDate(today.getDate() + daysUntilSunday);
    endOfWeek.setHours(23, 59, 59, 999);
    
    // Amanhã para excluir os cards de hoje
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    return flashcards.filter(card => {
      // Cards sem nextReviewDate não contam (já estão em "Para Revisar Hoje")
      if (!card.nextReviewDate) return false;
      
      const reviewDate = new Date(card.nextReviewDate);
      reviewDate.setHours(0, 0, 0, 0);
      
      // Card está agendado para esta semana se a data está entre amanhã e o final da semana
      return reviewDate >= tomorrow && reviewDate <= endOfWeek;
    });
  };

  const flashcardsToReviewThisWeek = getFlashcardsToReviewThisWeek();

  const handleStartReviewToday = () => {
    if (flashcardsToReviewToday.length === 0) {
      toast.success('Parabéns! Você não tem flashcards para revisar hoje. 🎉');
      return;
    }
    onStartStudy(flashcardsToReviewToday);
  };

  const handleClearAll = async () => {
    if (window.confirm('Tem certeza que deseja limpar todos os flashcards?')) {
      try {
        await api.deleteAllFlashcards();
        setFlashcards([]);
      } catch (error) {
        console.error('Error clearing flashcards:', error);
        toast.error('Erro ao limpar flashcards');
      }
    }
  };

  // Filtrar flashcards baseado na busca
  const filteredFlashcards = flashcards.filter(card => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      card.front.toLowerCase().includes(searchLower) ||
      card.back.toLowerCase().includes(searchLower) ||
      (card.category && card.category.toLowerCase().includes(searchLower))
    );
  });

  return (
    <div className="flashcard-manager">
      <div className="manager-header">
        <button className="back-btn" onClick={onBack}>
          ← Voltar
        </button>
        <h1>🎴 Banco de Flashcards</h1>
        {flashcards.length > 0 && (
          <button className="clear-all-btn" onClick={handleClearAll} title="Limpar todos os flashcards">
            🗑️
          </button>
        )}
      </div>

      <div className="manager-content">
        {/* Card de Revisão de Hoje */}
        {flashcards.length > 0 && (
          <div className="review-today-card">
            <div className="review-card-content">
              <div className="review-card-icon">📅</div>
              <div className="review-card-info">
                <h2>Revisar Flashcards de Hoje</h2>
                <p>
                  Você tem <strong>{flashcardsToReviewToday.length}</strong> flashcard{flashcardsToReviewToday.length !== 1 ? 's' : ''} para revisar hoje
                </p>
              </div>
              <button
                className="review-today-btn"
                onClick={handleStartReviewToday}
                disabled={flashcardsToReviewToday.length === 0}
              >
                {flashcardsToReviewToday.length > 0 ? '📚 Iniciar Revisão' : '✅ Tudo em Dia!'}
              </button>
            </div>
          </div>
        )}

        {/* Heatmap de Atividade */}
        {flashcards.length > 0 && <ActivityHeatmap />}

        <div className="actions-bar">
          <button
            className="btn btn-secondary"
            onClick={() => {
              setEditingCard(null);
              setShowAddForm(!showAddForm);
            }}
          >
            {showAddForm ? 'Cancelar' : '➕ Adicionar Flashcard'}
          </button>
        </div>

        {showAddForm && (
          <AddFlashcardForm
            flashcard={editingCard}
            onAdd={handleAdd}
            onUpdate={handleUpdate}
            onCancel={() => {
              setShowAddForm(false);
              setEditingCard(null);
            }}
          />
        )}

        {/* Estatísticas */}
        <div className="flashcards-stats-section">
          <h2>📊 Estatísticas dos Flashcards</h2>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon">📚</div>
              <div className="stat-content">
                <div className="stat-value">{flashcards.length}</div>
                <div className="stat-label">Total de Flashcards</div>
              </div>
            </div>
            
            <div className="stat-card">
              <div className="stat-icon">📅</div>
              <div className="stat-content">
                <div className="stat-value">
                  {flashcards.filter(card => {
                    if (!card.nextReviewDate) return true;
                    const reviewDate = new Date(card.nextReviewDate);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    reviewDate.setHours(0, 0, 0, 0);
                    return reviewDate <= today;
                  }).length}
                </div>
                <div className="stat-label">Para Revisar Hoje</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">📆</div>
              <div className="stat-content">
                <div className="stat-value">
                  {flashcardsToReviewThisWeek.length}
                </div>
                <div className="stat-label">Cards para a Semana</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">⚠️</div>
              <div className="stat-content">
                <div className="stat-value">
                  {flashcards.filter(card => card.difficulty === 'hard').length}
                </div>
                <div className="stat-label">Cards Difíceis</div>
              </div>
            </div>
          </div>
        </div>

        {/* Barra de Pesquisa */}
        {flashcards.length > 0 && (
          <div className="search-section">
            <div className="search-container">
              <input
                type="text"
                className="search-input"
                placeholder="🔍 Buscar flashcards por palavra ou frase..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  className="clear-search-btn"
                  onClick={() => setSearchTerm('')}
                  title="Limpar busca"
                >
                  ×
                </button>
              )}
            </div>
            {searchTerm && (
              <div className="search-results-info">
                {filteredFlashcards.length === 0 ? (
                  <span>Nenhum flashcard encontrado</span>
                ) : (
                  <span>{filteredFlashcards.length} flashcard{filteredFlashcards.length !== 1 ? 's' : ''} encontrado{filteredFlashcards.length !== 1 ? 's' : ''}</span>
                )}
              </div>
            )}
          </div>
        )}

        {flashcards.length === 0 ? (
          <div className="empty-flashcards">
            <p>Nenhum flashcard cadastrado ainda.</p>
            <p>Adicione flashcards para começar a estudar!</p>
          </div>
        ) : (
          <div className="flashcards-grid">
            {filteredFlashcards.length === 0 && searchTerm ? (
              <div className="no-results">
                <p>Nenhum flashcard encontrado para "{searchTerm}"</p>
                <button
                  className="clear-search-link"
                  onClick={() => setSearchTerm('')}
                >
                  Limpar busca
                </button>
              </div>
            ) : (
              filteredFlashcards.map((card) => (
                <div key={card.id} className="flashcard-item">
                  <div className="card-content">
                    <div className="card-front">
                      <div dangerouslySetInnerHTML={{ __html: card.front }} />
                    </div>
                    {revealedCards.has(card.id) ? (
                      <>
                        <div className="card-back">
                          <div dangerouslySetInnerHTML={{ __html: card.back }} />
                          <button
                            className="hide-btn"
                            onClick={() => {
                              setRevealedCards(prev => {
                                const newSet = new Set(prev);
                                newSet.delete(card.id);
                                return newSet;
                              });
                            }}
                            title="Ocultar verso"
                          >
                            👁️‍🗨️
                          </button>
                        </div>
                      </>
                    ) : (
                      <button
                        className="reveal-btn"
                        onClick={() => {
                          setRevealedCards(prev => new Set([...prev, card.id]));
                        }}
                      >
                        👁️ Mostrar Verso
                      </button>
                    )}
                  </div>
                  {card.category && (
                    <div className="card-footer-actions">
                      <span className="card-category">{card.category}</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function AddFlashcardForm({ flashcard, onAdd, onUpdate, onCancel }) {
  const [formData, setFormData] = useState({
    front: flashcard?.front || '',
    back: flashcard?.back || '',
    category: flashcard?.category || '',
  });
  const [invertCard, setInvertCard] = useState(false);
  const frontEditorRef = useRef(null);
  const backEditorRef = useRef(null);

  useEffect(() => {
    if (flashcard) {
      if (frontEditorRef.current) {
        frontEditorRef.current.innerHTML = flashcard.front || '';
      }
      if (backEditorRef.current) {
        backEditorRef.current.innerHTML = flashcard.back || '';
      }
    }
  }, [flashcard]);

  const handleFormat = (command, editorRef) => {
    if (editorRef?.current) {
      editorRef.current.focus();
      document.execCommand(command, false, null);
    }
  };

  const handleInsertImage = (editorRef) => {
    if (!editorRef?.current) return;
    
    const url = prompt('Digite a URL da imagem:');
    if (url) {
      editorRef.current.focus();
      const img = document.createElement('img');
      img.src = url;
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
      img.style.display = 'block';
      img.style.margin = '0.5rem 0';
      const selection = window.getSelection();
      if (selection.rangeCount > 0) {
        selection.getRangeAt(0).insertNode(img);
      } else {
        editorRef.current.appendChild(img);
      }
    }
  };

  const handleImageUpload = (e, editorRef) => {
    if (!editorRef?.current) return;
    
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = document.createElement('img');
        img.src = event.target.result;
        img.style.maxWidth = '100%';
        img.style.height = 'auto';
        img.style.display = 'block';
        img.style.margin = '0.5rem 0';
        const selection = window.getSelection();
        if (selection.rangeCount > 0) {
          selection.getRangeAt(0).insertNode(img);
        } else {
          editorRef.current.appendChild(img);
        }
        editorRef.current.focus();
      };
      reader.readAsDataURL(file);
    }
    // Reset input para permitir selecionar o mesmo arquivo novamente
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const frontContent = frontEditorRef.current ? frontEditorRef.current.innerHTML : '';
    const backContent = backEditorRef.current ? backEditorRef.current.innerHTML : '';
    
    if (!frontContent.trim() || !backContent.trim()) {
      toast.error('Por favor, preencha a frente e o verso do flashcard.');
      return;
    }

    const submitData = {
      ...formData,
      front: frontContent,
      back: backContent,
    };

    try {
      if (flashcard) {
        await onUpdate({ ...flashcard, ...submitData });
      } else {
        // Adicionar o flashcard normal
        await onAdd(submitData);
        
        // Se o checkbox de inverter estiver selecionado, criar também o card invertido
        if (invertCard) {
          const invertedCard = {
            front: backContent,
            back: frontContent,
            category: formData.category,
          };
          await onAdd(invertedCard);
        }
        
        // Limpar editores após adicionar
        if (frontEditorRef.current) {
          frontEditorRef.current.innerHTML = '';
        }
        if (backEditorRef.current) {
          backEditorRef.current.innerHTML = '';
        }
        
        // Resetar o checkbox
        setInvertCard(false);
      }
    } catch (error) {
      console.error('Error submitting flashcard:', error);
      toast.error('Erro ao salvar flashcard');
    }
  };

  const handleCancel = () => {
    // Limpar editores ao cancelar
    if (frontEditorRef.current) {
      frontEditorRef.current.innerHTML = '';
    }
    if (backEditorRef.current) {
      backEditorRef.current.innerHTML = '';
    }
    onCancel();
  };

  return (
    <div className="add-flashcard-form">
      <h2>{flashcard ? 'Editar Flashcard' : 'Adicionar Novo Flashcard'}</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Frente (Pergunta/Conceito) *</label>
          <div className="editor-toolbar">
            <button
              type="button"
              className="format-btn"
              onClick={() => handleFormat('bold', frontEditorRef)}
              title="Negrito"
            >
              <strong>B</strong>
            </button>
            <button
              type="button"
              className="format-btn"
              onClick={() => handleFormat('italic', frontEditorRef)}
              title="Itálico"
            >
              <em>I</em>
            </button>
            <button
              type="button"
              className="format-btn"
              onClick={() => handleFormat('underline', frontEditorRef)}
              title="Sublinhado"
            >
              <u>U</u>
            </button>
            <div className="toolbar-divider"></div>
            <button
              type="button"
              className="format-btn"
              onClick={() => handleInsertImage(frontEditorRef)}
              title="Inserir imagem por URL"
            >
              🖼️ URL
            </button>
            <label className="format-btn image-upload-btn" title="Enviar imagem">
              📤 Upload
              <input
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => handleImageUpload(e, frontEditorRef)}
              />
            </label>
          </div>
          <div
            ref={frontEditorRef}
            className="rich-text-editor"
            contentEditable
            suppressContentEditableWarning
            data-placeholder="Digite a pergunta ou conceito que aparecerá na frente do card..."
          />
        </div>

        <div className="form-group">
          <label>Verso (Resposta/Definição) *</label>
          <div className="editor-toolbar">
            <button
              type="button"
              className="format-btn"
              onClick={() => handleFormat('bold', backEditorRef)}
              title="Negrito"
            >
              <strong>B</strong>
            </button>
            <button
              type="button"
              className="format-btn"
              onClick={() => handleFormat('italic', backEditorRef)}
              title="Itálico"
            >
              <em>I</em>
            </button>
            <button
              type="button"
              className="format-btn"
              onClick={() => handleFormat('underline', backEditorRef)}
              title="Sublinhado"
            >
              <u>U</u>
            </button>
            <div className="toolbar-divider"></div>
            <button
              type="button"
              className="format-btn"
              onClick={() => handleInsertImage(backEditorRef)}
              title="Inserir imagem por URL"
            >
              🖼️ URL
            </button>
            <label className="format-btn image-upload-btn" title="Enviar imagem">
              📤 Upload
              <input
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => handleImageUpload(e, backEditorRef)}
              />
            </label>
          </div>
          <div
            ref={backEditorRef}
            className="rich-text-editor"
            contentEditable
            suppressContentEditableWarning
            data-placeholder="Digite a resposta ou definição que aparecerá no verso do card..."
          />
        </div>

        <div className="form-group">
          <label>Categoria (opcional)</label>
          <input
            type="text"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            placeholder="Ex: Matemática, História, Vocabulário..."
          />
        </div>

        {!flashcard && (
          <div className="form-group">
            <label className="invert-checkbox-label">
              <input
                type="checkbox"
                checked={invertCard}
                onChange={(e) => setInvertCard(e.target.checked)}
                className="invert-checkbox"
              />
              <span>🔄 Criar também card invertido (frente vira verso e vice-versa)</span>
            </label>
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={handleCancel}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary">
            {flashcard ? 'Atualizar' : 'Adicionar'} Flashcard
          </button>
        </div>
      </form>
    </div>
  );
}

function ActivityHeatmap() {
  const [activityData, setActivityData] = useState({});
  const [flashcards, setFlashcards] = useState([]);
  const [hoveredDay, setHoveredDay] = useState(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });

  const loadActivityData = async () => {
    try {
      const data = await api.fetchFlashcardActivity();
      setActivityData(data);
    } catch (error) {
      console.error('Error loading flashcard activity:', error);
      setActivityData({});
    }
  };

  const loadFlashcards = async () => {
    try {
      const data = await api.fetchFlashcards();
      setFlashcards(data);
    } catch (error) {
      console.error('Error loading flashcards:', error);
      setFlashcards([]);
    }
  };

  useEffect(() => {
    loadActivityData();
    loadFlashcards();
    
    // Atualizar periodicamente para pegar mudanças
    const interval = setInterval(() => {
      loadActivityData();
      loadFlashcards();
    }, 2000);
    
    return () => {
      clearInterval(interval);
    };
  }, []);

  // Gerar array de dias do ano atual organizados em semanas
  const generateYearDays = () => {
    const today = new Date();
    const year = today.getFullYear();
    const startOfYear = new Date(year, 0, 1);
    
    // Encontrar o primeiro domingo antes ou no início do ano
    const firstDayOfYear = startOfYear.getDay();
    const daysToSubtract = firstDayOfYear === 0 ? 0 : firstDayOfYear;
    const firstDate = new Date(startOfYear);
    firstDate.setDate(firstDate.getDate() - daysToSubtract);
    
    // Gerar 53 semanas (371 dias) para cobrir o ano completo
    // Organizar em semanas: cada semana tem 7 dias
    // O grid será organizado em 53 colunas (semanas) e 7 linhas (dias da semana)
    const totalDays = 53 * 7;
    const dates = [];
    
    for (let i = 0; i < totalDays; i++) {
      const date = new Date(firstDate);
      date.setDate(date.getDate() + i);
      dates.push(date);
    }
    
    // Reorganizar os dias para que cada linha contenha todos os dias da semana
    // Linha 0: todos os domingos (semana 1, semana 2, ..., semana 53)
    // Linha 1: todos os segundas (semana 1, semana 2, ..., semana 53)
    // etc.
    const organizedDates = [];
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
      for (let week = 0; week < 53; week++) {
        const index = week * 7 + dayOfWeek;
        if (index < dates.length) {
          organizedDates.push(dates[index]);
        }
      }
    }
    
    return organizedDates.length > 0 ? organizedDates : dates;
  };

  const yearDays = generateYearDays();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Verificar se a data está no ano atual
  const isCurrentYear = (date) => {
    return date.getFullYear() === today.getFullYear();
  };

  // Calcular flashcards previstos para cada dia futuro
  const getScheduledFlashcards = (dateKey) => {
    return flashcards.filter(card => {
      if (!card.nextReviewDate) return false;
      return card.nextReviewDate === dateKey;
    }).length;
  };

  // Para o dia de hoje, calcular quantos flashcards ainda estão previstos
  const getTodayScheduled = () => {
    const todayKey = today.toISOString().split('T')[0];
    return flashcards.filter(card => {
      // Cards sem nextReviewDate devem ser revisados hoje
      if (!card.nextReviewDate) return true;
      // Cards com nextReviewDate igual a hoje
      if (card.nextReviewDate === todayKey) {
        // Se já foi revisado hoje, não conta como previsto
        if (card.lastReviewed === todayKey) return false;
        return true;
      }
      return false;
    }).length;
  };

  // Encontrar o máximo de flashcards resolvidos em um único dia para normalizar as cores
  const maxCount = Math.max(...Object.values(activityData), 1);

  // Encontrar o máximo de flashcards agendados para normalizar cores futuras
  const futureDates = yearDays.filter(date => {
    const normalizedDate = new Date(date);
    normalizedDate.setHours(0, 0, 0, 0);
    return normalizedDate > today && isCurrentYear(date);
  });
  const maxScheduled = Math.max(...futureDates.map(date => getScheduledFlashcards(date.toISOString().split('T')[0])), 1);

  // Função para obter a cor baseada na quantidade (usando cores do projeto)
  const getColor = (count) => {
    if (!count || count === 0) return '#e5e7eb';
    const intensity = Math.min(count / maxCount, 1);
    if (intensity <= 0.25) return '#c7d2fe';
    if (intensity <= 0.5) return '#a5b4fc';
    if (intensity <= 0.75) return '#818cf8';
    return '#667eea';
  };

  // Função para obter a cor de flashcards futuros (tom diferente)
  const getFutureColor = (scheduledCount) => {
    if (!scheduledCount || scheduledCount === 0) return '#f3f4f6';
    const intensity = Math.min(scheduledCount / maxScheduled, 1);
    // Usar tons de verde/amarelo para futuros
    if (intensity <= 0.25) return '#fef3c7'; // amarelo claro
    if (intensity <= 0.5) return '#fde68a'; // amarelo médio
    if (intensity <= 0.75) return '#fcd34d'; // amarelo mais escuro
    return '#fbbf24'; // amarelo escuro
  };

  // Formatar data para exibição
  const formatDate = (date) => {
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    return `${days[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  };

  const handleSquareHover = (e, date, count, scheduledCount, isToday) => {
    if (isCurrentYear(date)) {
      setHoveredDay({ date, count, scheduledCount, isToday });
      setTooltipPosition({ x: e.clientX, y: e.clientY });
    }
  };

  const handleSquareLeave = () => {
    setHoveredDay(null);
  };

  // Obter contagem de flashcards resolvidos hoje
  const todayKey = today.toISOString().split('T')[0];
  const todayCount = activityData[todayKey] || 0;
  const todayScheduled = getTodayScheduled();

  return (
    <div className="activity-heatmap">
      <div className="heatmap-header">
        <h3>Atividade de Estudo</h3>
        <p className="heatmap-subtitle">
          {todayCount > 0 
            ? `Resolvidos ${todayCount} flashcard${todayCount !== 1 ? 's' : ''} hoje`
            : 'Nenhum flashcard resolvido hoje'}
        </p>
      </div>
      
      <div className="heatmap-container">
        <div className="heatmap-grid">
          {/* Grid de quadrados */}
          <div className="heatmap-squares">
            {yearDays.map((date, index) => {
              // Normalize date to midnight for accurate comparison
              const normalizedDate = new Date(date);
              normalizedDate.setHours(0, 0, 0, 0);
              
              const dateKey = date.toISOString().split('T')[0];
              const count = activityData[dateKey] || 0;
              const isToday = dateKey === todayKey;
              const isPast = normalizedDate < today && isCurrentYear(date);
              const isFuture = normalizedDate > today && isCurrentYear(date);
              const scheduledCount = isFuture ? getScheduledFlashcards(dateKey) : (isToday ? todayScheduled : 0);
              
              return (
                <div
                  key={index}
                  className={`heatmap-square ${isToday ? 'today' : ''} ${!isCurrentYear(date) ? 'other-year' : ''} ${isFuture ? 'future' : ''}`}
                  style={{
                    backgroundColor: isFuture ? getFutureColor(scheduledCount) : getColor(count),
                    border: isToday ? '2px solid #764ba2' : '1px solid rgba(102, 126, 234, 0.1)',
                  }}
                  onMouseEnter={(e) => handleSquareHover(e, date, count, scheduledCount, isToday)}
                  onMouseMove={(e) => setTooltipPosition({ x: e.clientX, y: e.clientY })}
                  onMouseLeave={handleSquareLeave}
                />
              );
            })}
          </div>
        </div>
        
        {/* Legenda */}
        <div className="heatmap-legend">
          <div className="legend-section">
            <span className="legend-label">Resolvidos:</span>
            <div className="legend-squares">
              <div className="legend-square" style={{ backgroundColor: '#e5e7eb' }}></div>
              <div className="legend-square" style={{ backgroundColor: '#c7d2fe' }}></div>
              <div className="legend-square" style={{ backgroundColor: '#a5b4fc' }}></div>
              <div className="legend-square" style={{ backgroundColor: '#818cf8' }}></div>
              <div className="legend-square" style={{ backgroundColor: '#667eea' }}></div>
            </div>
            <span className="legend-label">Mais</span>
          </div>
          <div className="legend-section" style={{ marginLeft: '1.5rem' }}>
            <span className="legend-label">Previstos:</span>
            <div className="legend-squares">
              <div className="legend-square" style={{ backgroundColor: '#f3f4f6' }}></div>
              <div className="legend-square" style={{ backgroundColor: '#fef3c7' }}></div>
              <div className="legend-square" style={{ backgroundColor: '#fde68a' }}></div>
              <div className="legend-square" style={{ backgroundColor: '#fcd34d' }}></div>
              <div className="legend-square" style={{ backgroundColor: '#fbbf24' }}></div>
            </div>
            <span className="legend-label">Mais</span>
          </div>
        </div>
      </div>

      {/* Tooltip */}
      {hoveredDay && (
        <div
          className="heatmap-tooltip"
          style={{
            left: `${tooltipPosition.x + 10}px`,
            top: `${tooltipPosition.y - 40}px`,
          }}
        >
          <div className="tooltip-date">{formatDate(hoveredDay.date)}</div>
          {hoveredDay.isToday ? (
            <>
              <div className="tooltip-count">
                {hoveredDay.count} flashcard{hoveredDay.count !== 1 ? 's' : ''} resolvido{hoveredDay.count !== 1 ? 's' : ''} hoje
              </div>
              {hoveredDay.scheduledCount > 0 && (
                <div className="tooltip-count" style={{ marginTop: '0.25rem' }}>
                  {hoveredDay.scheduledCount} flashcard{hoveredDay.scheduledCount !== 1 ? 's' : ''} previsto{hoveredDay.scheduledCount !== 1 ? 's' : ''} para hoje
                </div>
              )}
            </>
          ) : hoveredDay.date > today ? (
            <div className="tooltip-count">
              {hoveredDay.scheduledCount} flashcard{hoveredDay.scheduledCount !== 1 ? 's' : ''} previsto{hoveredDay.scheduledCount !== 1 ? 's' : ''} para este dia
            </div>
          ) : (
            <div className="tooltip-count">
              {hoveredDay.count} flashcard{hoveredDay.count !== 1 ? 's' : ''} resolvido{hoveredDay.count !== 1 ? 's' : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default FlashcardManager;

