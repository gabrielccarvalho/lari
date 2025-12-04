import { useEffect, useState, useRef, useCallback } from 'react';
import { processSM2Response } from '../utils/sm2Algorithm';
import * as api from '../utils/api';
import './FlashcardMode.css';

function FlashcardMode({ flashcards, onBack, onUpdateFlashcard }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [knownCards, setKnownCards] = useState([]);
  const [selectedWord, setSelectedWord] = useState(null);
  const [wordSearchResults, setWordSearchResults] = useState([]);
  const [allFlashcards, setAllFlashcards] = useState([]);
  const [hasSeenBack, setHasSeenBack] = useState(false);
  const [highlightedWord, setHighlightedWord] = useState(null);
  const cardFrontContentRef = useRef(null);
  const cardBackContentRef = useRef(null);
  const hoverTimerRef = useRef(null);
  const currentHoveredWordRef = useRef(null);
  const highlightRangeRef = useRef(null);

  // Carregar todos os flashcards para busca
  useEffect(() => {
    const loadAllFlashcards = async () => {
      try {
        const data = await api.fetchFlashcards();
        setAllFlashcards(data);
      } catch (error) {
        console.error('Error loading flashcards for search:', error);
      }
    };
    loadAllFlashcards();
  }, []);

  // Filtrar apenas flashcards que estão devidos para revisão (baseado em SM-2)
  const getDueFlashcards = () => {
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

  const filteredFlashcards = getDueFlashcards();

  // Buscar palavra nos flashcards
  const searchWordInFlashcards = useCallback((word) => {
    if (!word || word.length < 2 || allFlashcards.length === 0) {
      setWordSearchResults([]);
      return;
    }

    const wordLower = word.toLowerCase();
    
    const results = allFlashcards.filter(card => {
      // Remover tags HTML para busca mais precisa
      const frontText = card.front.replace(/<[^>]*>/g, ' ').toLowerCase();
      const backText = card.back.replace(/<[^>]*>/g, ' ').toLowerCase();
      
      // Buscar palavra completa (não apenas como substring)
      const frontWords = frontText.split(/\s+/);
      const backWords = backText.split(/\s+/);
      
      const frontMatch = frontWords.some(w => w.includes(wordLower));
      const backMatch = backWords.some(w => w.includes(wordLower));
      
      return frontMatch || backMatch;
    });

    setWordSearchResults(results);
  }, [allFlashcards]);

  // Remover destaque anterior
  const removeHighlight = useCallback(() => {
    if (highlightRangeRef.current) {
      try {
        const selection = window.getSelection();
        selection.removeAllRanges();
        highlightRangeRef.current = null;
        setHighlightedWord(null);
      } catch (e) {
        // Ignorar erros ao remover destaque
      }
    }
  }, []);

  // Destacar palavra no range
  const highlightWord = useCallback((range) => {
    // Remover destaque anterior
    removeHighlight();
    
    if (!range) return;
    
    try {
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      highlightRangeRef.current = range;
    } catch (e) {
      console.error('Error highlighting word:', e);
    }
  }, [removeHighlight]);

  // Extrair palavra sob o cursor do mouse e retornar range e palavra
  const getWordAtPosition = useCallback((x, y) => {
    let range = null;
    
    // Tentar diferentes métodos para obter o range
    if (document.caretRangeFromPoint) {
      range = document.caretRangeFromPoint(x, y);
    } else if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(x, y);
      if (pos) {
        range = document.createRange();
        range.setStart(pos.offsetNode, pos.offset);
        range.setEnd(pos.offsetNode, pos.offset);
      }
    }
    
    if (!range) {
      return { word: null, range: null };
    }

    // Expandir range para pegar a palavra completa
    try {
      const node = range.startContainer;
      if (node && node.nodeType === Node.TEXT_NODE) {
        const textContent = node.textContent || '';
        const offset = range.startOffset;
        
        // Encontrar início e fim da palavra
        let start = offset;
        let end = offset;
        
        // Expandir para trás até encontrar início da palavra
        while (start > 0 && /[\w\u00C0-\u017F]/.test(textContent[start - 1])) {
          start--;
        }
        
        // Expandir para frente até encontrar fim da palavra
        while (end < textContent.length && /[\w\u00C0-\u017F]/.test(textContent[end])) {
          end++;
        }
        
        if (start < end) {
          const word = textContent.substring(start, end).toLowerCase().replace(/[^\w\u00C0-\u017F\s]/g, '');
          if (word && word.length >= 2) {
            // Criar range para a palavra completa
            const wordRange = document.createRange();
            wordRange.setStart(node, start);
            wordRange.setEnd(node, end);
            return { word, range: wordRange };
          }
        }
      } else {
        // Fallback: tentar usar o método expand se disponível
        try {
          if (typeof range.expand === 'function') {
            range.expand('word');
            const word = range.toString().trim().toLowerCase().replace(/[^\w\u00C0-\u017F\s]/g, '');
            if (word && word.length >= 2) {
              return { word, range };
            }
          }
        } catch (e) {
          // Ignorar erro se expand não funcionar
        }
      }
      
      return { word: null, range: null };
    } catch (error) {
      console.error('Error getting word at position:', error);
      return { word: null, range: null };
    }
  }, []);

  // Detectar hover sobre palavras
  useEffect(() => {
    // Só permitir busca se:
    // 1. O card estiver virado (verso visível) OU
    // 2. O verso já foi visto pelo menos uma vez (para permitir busca na frente)
    if (!isFlipped && !hasSeenBack) {
      // Limpar timer e estado se não atender os requisitos
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      currentHoveredWordRef.current = null;
      removeHighlight();
      return;
    }

    const handleMouseMove = (e) => {
      const cardFrontContent = cardFrontContentRef.current;
      const cardBackContent = cardBackContentRef.current;
      
      // Determinar qual conteúdo verificar baseado no estado do card
      let targetContent = null;
      if (isFlipped && cardBackContent) {
        // Se o card está virado, verificar apenas o verso
        targetContent = cardBackContent;
      } else if (!isFlipped && hasSeenBack && cardFrontContent) {
        // Se o card não está virado mas o verso já foi visto, verificar apenas a frente
        targetContent = cardFrontContent;
      }
      
      if (!targetContent) return;
      
      // Verificar se o target está dentro do card content ou seus filhos
      let target = e.target;
      let isInsideCard = false;
      
      while (target && target !== document.body) {
        if (targetContent && (target === targetContent || targetContent.contains(target))) {
          isInsideCard = true;
          break;
        }
        target = target.parentElement;
      }
      
      if (!isInsideCard) {
        // Limpar timer se saiu do conteúdo
        if (hoverTimerRef.current) {
          clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
        }
        currentHoveredWordRef.current = null;
        removeHighlight();
        return;
      }

      // Obter palavra sob o cursor
      const { word, range: wordRange } = getWordAtPosition(e.clientX, e.clientY);
      
      if (!word || !wordRange) {
        // Limpar timer se não há palavra válida
        if (hoverTimerRef.current) {
          clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
        }
        currentHoveredWordRef.current = null;
        removeHighlight();
        return;
      }

      // Destacar a palavra
      highlightWord(wordRange);
      setHighlightedWord(word);

      // Se a palavra mudou, resetar o timer
      if (currentHoveredWordRef.current !== word) {
        if (hoverTimerRef.current) {
          clearTimeout(hoverTimerRef.current);
        }
        currentHoveredWordRef.current = word;
        
        // Iniciar timer para buscar após 1.5 segundos
        hoverTimerRef.current = setTimeout(() => {
          setSelectedWord(word);
          searchWordInFlashcards(word);
          hoverTimerRef.current = null;
        }, 1500);
      }
    };

    const handleMouseLeave = (e) => {
      const cardFrontContent = cardFrontContentRef.current;
      const cardBackContent = cardBackContentRef.current;
      
      // Determinar qual conteúdo verificar
      let targetContent = null;
      if (isFlipped && cardBackContent) {
        targetContent = cardBackContent;
      } else if (!isFlipped && hasSeenBack && cardFrontContent) {
        targetContent = cardFrontContent;
      }
      
      if (!targetContent) return;
      
      const relatedTarget = e.relatedTarget;
      const isStillInside = 
        targetContent && relatedTarget && targetContent.contains(relatedTarget);
      
      if (!isStillInside) {
        // Limpar timer quando o mouse sai do card
        if (hoverTimerRef.current) {
          clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
        }
        currentHoveredWordRef.current = null;
        removeHighlight();
      }
    };

    // Adicionar listeners no documento para capturar movimento em qualquer lugar
    document.addEventListener('mousemove', handleMouseMove);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
      removeHighlight();
    };
  }, [searchWordInFlashcards, getWordAtPosition, isFlipped, hasSeenBack, removeHighlight, highlightWord]);

  // Ajustar índice se estiver fora dos limites
  useEffect(() => {
    if (filteredFlashcards.length > 0 && currentIndex >= filteredFlashcards.length) {
      setCurrentIndex(0);
    }
    setIsFlipped(false);
    setHasSeenBack(false); // Resetar quando muda de card
    removeHighlight(); // Remover destaque ao mudar de card
  }, [filteredFlashcards.length, currentIndex, removeHighlight]);

  const currentCard = filteredFlashcards[currentIndex];

  const handleFlip = () => {
    const newFlippedState = !isFlipped;
    setIsFlipped(newFlippedState);
    
    // Marcar que o verso foi visto quando o card é virado
    if (newFlippedState) {
      setHasSeenBack(true);
    }
  };

  const handleNext = () => {
    if (currentIndex < filteredFlashcards.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      // Se chegou ao último card, verificar se ainda há cards devidos após atualização
      // O useEffect vai atualizar filteredFlashcards e mostrar a tela de conclusão se necessário
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  // Verificar se ainda há flashcards para revisar hoje
  const getFlashcardsToReviewToday = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return flashcards.filter(card => {
      if (!card.nextReviewDate) return true;
      const reviewDate = new Date(card.nextReviewDate);
      reviewDate.setHours(0, 0, 0, 0);
      return reviewDate <= today;
    });
  };


  const handleDifficulty = (difficulty) => {
    if (!knownCards.includes(currentCard.id) && difficulty !== 'repeat') {
      setKnownCards([...knownCards, currentCard.id]);
    }
    
    if (onUpdateFlashcard) {
      // Processar resposta usando algoritmo SM-2
      const updatedCard = processSM2Response(currentCard, difficulty);
      
      onUpdateFlashcard(updatedCard);
    }
    
    if (difficulty !== 'repeat') {
      handleNext();
    } else {
      // Se for repetir, apenas vira o card de volta
      setIsFlipped(false);
    }
  };

  const handleReset = () => {
    setCurrentIndex(0);
    setIsFlipped(false);
    setKnownCards([]);
  };

  if (flashcards.length === 0) {
    return (
      <div className="flashcard-mode">
        <div className="flashcard-header">
          <button className="back-btn" onClick={onBack}>
            ← Voltar
          </button>
        </div>
        <div className="no-flashcards">
          <p>Nenhum flashcard disponível.</p>
          <p>Adicione flashcards no gerenciador para começar a estudar.</p>
        </div>
      </div>
    );
  }

  if (filteredFlashcards.length === 0) {
    return (
      <div className="flashcard-mode">
        <div className="flashcard-header">
          <button className="back-btn" onClick={onBack}>
            ← Voltar
          </button>
        </div>
        <div className="no-flashcards">
          <p>🎉 Não há flashcards para serem revisados no momento!</p>
          <p>Todos os flashcards já foram revisados ou ainda não estão devidos para revisão.</p>
          <button className="back-btn" onClick={onBack} style={{ marginTop: '1rem' }}>
            Voltar para Banco de Flashcards
          </button>
        </div>
      </div>
    );
  }

  if (!currentCard) {
    return null;
  }


  // Se não há currentCard mas há flashcards filtrados, pode ser um problema de índice
  if (!currentCard && filteredFlashcards.length > 0) {
    // Resetar índice e tentar novamente
    if (currentIndex >= filteredFlashcards.length) {
      setCurrentIndex(0);
      return null; // Retornar null para permitir re-render
    }
    return null;
  }

  // Se não há currentCard e não há flashcards filtrados, mas há flashcards totais
  if (!currentCard && filteredFlashcards.length === 0 && flashcards.length > 0) {
    // Já foi tratado acima, mas garantir que não retorne null
    return null;
  }

  if (!currentCard) {
    return null;
  }

  return (
    <div className="flashcard-mode">
      <div className="flashcard-header">
        <div className="header-left">
          <button className="back-btn" onClick={onBack}>
            ← Voltar
          </button>
          <h1 className="page-title">🎴 Flashcards</h1>
        </div>
        <div className="header-right">
          <div className="flashcard-progress">
            <span>Card {currentIndex + 1} de {filteredFlashcards.length}</span>
            <div className="progress-bar">
              <div 
                className="progress-fill" 
                style={{ width: `${((currentIndex + 1) / filteredFlashcards.length) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flashcard-content-wrapper">
        <div className="flashcard-container">
          <div 
            className={`flashcard ${isFlipped ? 'flipped' : ''}`}
            onClick={handleFlip}
          >
            <div className="flashcard-front">
              <div className="card-header">
                <h3 className="card-front-title">Frente</h3>
              </div>
              <div className="card-content" ref={cardFrontContentRef}>
                <div dangerouslySetInnerHTML={{ __html: currentCard.front }} />
              </div>
              {currentCard.category && (
                <div className="card-footer">
                  <span className="badge category">{currentCard.category}</span>
                </div>
              )}
            </div>

            <div className="flashcard-back">
              <div className="card-header">
                <h3 className="card-front-title">Verso</h3>
              </div>
              <div className="card-content" ref={cardBackContentRef}>
                <div className="answer-section">
                  <div className="correct-answer">
                    <div className="answer-text" dangerouslySetInnerHTML={{ __html: currentCard.back }} />
                  </div>
                </div>
              </div>
              <div className="card-footer">
                <div className="action-buttons">
                  <button 
                    className="difficulty-btn repeat-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDifficulty('repeat');
                    }}
                  >
                    Repetir
                  </button>
                  <button 
                    className="difficulty-btn easy-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDifficulty('easy');
                    }}
                  >
                    Fácil
                  </button>
                  <button 
                    className="difficulty-btn medium-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDifficulty('medium');
                    }}
                  >
                    Médio
                  </button>
                  <button 
                    className="difficulty-btn hard-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDifficulty('hard');
                    }}
                  >
                    Difícil
                  </button>
                </div>
                {currentCard.category && (
                  <span className="badge category">{currentCard.category}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Painel inferior de busca de palavras */}
      {selectedWord && (
        <div className="word-search-panel">
          <div className="panel-header">
            <h3>🔍 Busca: "{selectedWord}"</h3>
              <button 
                className="panel-close-btn"
                onClick={() => {
                  setSelectedWord(null);
                  setWordSearchResults([]);
                  currentHoveredWordRef.current = null;
                  if (hoverTimerRef.current) {
                    clearTimeout(hoverTimerRef.current);
                    hoverTimerRef.current = null;
                  }
                  removeHighlight();
                }}
              >
                ×
              </button>
          </div>
          <div className="panel-content">
            {wordSearchResults.length === 0 ? (
              <div className="no-results-message">
                <p>Nenhum flashcard encontrado contendo "{selectedWord}"</p>
              </div>
            ) : (
              <>
                <div className="results-count">
                  {wordSearchResults.length} flashcard{wordSearchResults.length !== 1 ? 's' : ''} encontrado{wordSearchResults.length !== 1 ? 's' : ''}
                </div>
                <div className="search-results-list">
                  {wordSearchResults.map((card) => (
                    <div key={card.id} className="search-result-card">
                      <div className="result-front">
                        <div className="result-label">Frente:</div>
                        <div 
                          className="result-content"
                          dangerouslySetInnerHTML={{ __html: card.front }}
                        />
                      </div>
                      <div className="result-back">
                        <div className="result-label">Verso:</div>
                        <div 
                          className="result-content"
                          dangerouslySetInnerHTML={{ __html: card.back }}
                        />
                      </div>
                      {card.category && (
                        <div className="result-category">
                          <span className="badge category">{card.category}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div className="flashcard-navigation">
        <button
          className="nav-btn"
          onClick={handlePrevious}
          disabled={currentIndex === 0}
        >
          ← Anterior
        </button>
        <button
          className="flip-btn"
          onClick={handleFlip}
        >
          {isFlipped ? 'Ver Questão' : 'Ver Resposta'}
        </button>
        <button
          className="nav-btn"
          onClick={handleNext}
          disabled={currentIndex === filteredFlashcards.length - 1 || !isFlipped}
        >
          Próxima →
        </button>
      </div>
    </div>
  );
}

export default FlashcardMode;

