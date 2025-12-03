import { useEffect, useState } from 'react';
import { Toaster, toast } from 'sonner';
import './App.css';
import AddQuestionForm from './components/AddQuestionForm';
import Dashboard from './components/Dashboard';
import ExamFilterSidebar from './components/ExamFilterSidebar';
import ExamMode from './components/ExamMode';
import Filters from './components/Filters';
import FlashcardManager from './components/FlashcardManager';
import FlashcardMode from './components/FlashcardMode';
import Header from './components/Header';
import NavigationSidebar from './components/NavigationSidebar';
import NoOptionsAlert from './components/NoOptionsAlert';
import PDFUploader from './components/PDFUploader';
import QuestionList from './components/QuestionList';
import QuestionManager from './components/QuestionManager';
import QuestionSolver from './components/QuestionSolver';
import StudyManager from './components/StudyManager';
import * as api from './utils/api';

function App() {
  const [questions, setQuestions] = useState([]);
  const [filteredQuestions, setFilteredQuestions] = useState([]);
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [selectedYears, setSelectedYears] = useState([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState([]);
  const [showOnlyWrong, setShowOnlyWrong] = useState(false);
  const [showUploader, setShowUploader] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [currentView, setCurrentView] = useState('list'); // 'list', 'solve', 'exam', 'flashcard', 'flashcard-manager' ou 'study-manager'
  const [questionToSolve, setQuestionToSolve] = useState(null);
  const [examQuestions, setExamQuestions] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [flashcardsToStudy, setFlashcardsToStudy] = useState([]);
  const [showNoOptionsAlert, setShowNoOptionsAlert] = useState(false);
  const [showExamFilterSidebar, setShowExamFilterSidebar] = useState(false);

  // Carregar questões da API
  useEffect(() => {
    const loadQuestions = async () => {
      try {
        const data = await api.fetchQuestions();
        setQuestions(data);
      } catch (error) {
        console.error('Error loading questions:', error);
      }
    };
    loadQuestions();
  }, []);

  // Calcular questões sem alternativas
  const questionsWithoutOptions = questions.filter(q => !q.options || q.options.length === 0);
  const noOptionsCount = questionsWithoutOptions.length;

  // Mostrar alerta quando a página carregar ou atualizar (apenas na view 'list')
  useEffect(() => {
    if (currentView === 'list' && questions.length > 0 && noOptionsCount > 0) {
      // Verificar se o alerta já foi mostrado nesta sessão
      const alertShown = sessionStorage.getItem('noOptionsAlertShown');
      if (!alertShown) {
        setShowNoOptionsAlert(true);
        sessionStorage.setItem('noOptionsAlertShown', 'true');
      }
    }
  }, [currentView, questions.length, noOptionsCount]);

  // Resetar o alerta quando questões sem alternativas forem resolvidas
  useEffect(() => {
    if (noOptionsCount === 0) {
      sessionStorage.removeItem('noOptionsAlertShown');
    }
  }, [noOptionsCount]);

  // Aplicar filtros
  useEffect(() => {
    let filtered = [...questions];

    if (selectedSubjects.length > 0) {
      filtered = filtered.filter((q) => selectedSubjects.includes(q.subject));
    }

    if (selectedYears.length > 0) {
      filtered = filtered.filter((q) => selectedYears.includes(q.year));
    }

    if (selectedDifficulties.length > 0) {
      filtered = filtered.filter((q) => selectedDifficulties.includes(q.difficulty));
    }

    // Filtrar apenas questões erradas
    if (showOnlyWrong) {
      filtered = filtered.filter((q) => {
        // Questão errada: tem tentativas mas nem todas foram corretas
        return q.attempts && q.attempts > 0 && (q.correct || 0) < q.attempts;
      });
    }

    setFilteredQuestions(filtered);
  }, [questions, selectedSubjects, selectedYears, selectedDifficulties, showOnlyWrong]);

  const addQuestions = async (newQuestions) => {
    try {
      console.log(`📥 Recebendo ${newQuestions.length} questão(ões) para adicionar...`);
      
      // Remover campos que não devem ser enviados (Prisma gera automaticamente)
      const cleanedQuestions = newQuestions.map((q, idx) => {
        try {
          const cleaned = { ...q };
          delete cleaned.id; // Prisma gera o ID automaticamente
          
          // Validações básicas
          if (!cleaned.text || typeof cleaned.text !== 'string' || cleaned.text.trim().length === 0) {
            throw new Error(`Questão ${idx + 1}: Campo 'text' é obrigatório`);
          }
          
          // Garantir que options seja um array (pode estar vazio)
          if (!cleaned.options) {
            cleaned.options = [];
          } else if (!Array.isArray(cleaned.options)) {
            // Se não for array, tentar converter
            console.warn(`Questão ${idx + 1}: 'options' não é array, convertendo...`, cleaned.options);
            cleaned.options = [];
          }
          
          // Filtrar alternativas vazias ou inválidas
          cleaned.options = cleaned.options.filter(opt => 
            opt !== null && 
            opt !== undefined && 
            typeof opt === 'string' && 
            opt.trim().length > 0
          );
          
          // Se não houver alternativas válidas, criar array vazio
          // O Prisma aceita array vazio, então não há problema
          if (cleaned.options.length === 0) {
            console.log(`Questão ${idx + 1}: Sem alternativas válidas, será salva com array vazio`);
            cleaned.options = []; // Array vazio é válido no Prisma
          }
          
          // Log para debug
          console.log(`Questão ${idx + 1} processada:`, {
            textLength: cleaned.text.length,
            optionsCount: cleaned.options.length,
            hasCorrectAnswer: !!cleaned.correctAnswer
          });
          
          // Garantir que correctAnswer seja maiúscula ou null
          if (cleaned.correctAnswer) {
            cleaned.correctAnswer = String(cleaned.correctAnswer).trim().toUpperCase();
            if (!/^[A-E]$/.test(cleaned.correctAnswer)) {
              console.warn(`Questão ${idx + 1}: Resposta inválida "${cleaned.correctAnswer}", definindo como null`);
              cleaned.correctAnswer = null;
            }
          } else {
            cleaned.correctAnswer = null;
          }
          
          // Garantir que campos opcionais sejam null se vazios
          cleaned.subject = cleaned.subject && cleaned.subject.trim() !== '' ? cleaned.subject.trim() : null;
          cleaned.source = cleaned.source && cleaned.source.trim() !== '' ? cleaned.source.trim() : null;
          cleaned.explanation = cleaned.explanation && cleaned.explanation.trim() !== '' ? cleaned.explanation.trim() : null;
          cleaned.year = cleaned.year && !isNaN(cleaned.year) ? parseInt(cleaned.year) : null;
          cleaned.difficulty = cleaned.difficulty || null;
          
          // Garantir valores padrão
          cleaned.attempts = cleaned.attempts || 0;
          cleaned.correct = cleaned.correct || 0;
          cleaned.lastAttemptCorrect = cleaned.lastAttemptCorrect !== undefined ? cleaned.lastAttemptCorrect : null;
          
          return cleaned;
        } catch (error) {
          console.error(`Erro ao limpar questão ${idx + 1}:`, error);
          throw error;
        }
      });

      console.log(`📤 Enviando ${cleanedQuestions.length} questão(ões) limpa(s) para o backend...`);
      if (cleanedQuestions.length > 0) {
        console.log('📋 Exemplo de questão a ser enviada:', JSON.stringify(cleanedQuestions[0], null, 2));
      }
      
      try {
        const result = await api.createQuestionsBulk(cleanedQuestions);
        console.log(`✅ ${result.count || cleanedQuestions.length} questão(ões) criada(s) com sucesso!`);
      } catch (apiError) {
        console.error('❌ Erro ao criar questões no backend:', apiError);
        console.error('Mensagem de erro:', apiError.message);
        console.error('Stack trace:', apiError.stack);
        console.error('Questões que causaram erro:', JSON.stringify(cleanedQuestions, null, 2));
        
        // Extrair mensagem de erro mais detalhada
        let errorMessage = 'Erro ao adicionar questões';
        if (apiError.message) {
          errorMessage = apiError.message;
        } else if (apiError.error) {
          errorMessage = apiError.error;
        }
        
        // Criar erro mais detalhado
        const detailedError = new Error(errorMessage);
        detailedError.originalError = apiError;
        detailedError.questionsData = cleanedQuestions;
        throw detailedError;
      }
      
      const data = await api.fetchQuestions();
      setQuestions(data);
    } catch (error) {
      console.error('❌ Error adding questions:', error);
      const errorMessage = error.message || error.details || 'Erro desconhecido';
      toast.error(`Erro ao adicionar questões: ${errorMessage}`);
      throw error; // Re-throw para que o PDFUploader possa tratar
    }
  };

  const addQuestion = async (question) => {
    try {
      await api.createQuestion(question);
      const data = await api.fetchQuestions();
      setQuestions(data);
    } catch (error) {
      console.error('Error adding question:', error);
      toast.error('Erro ao adicionar questão');
    }
  };

  const deleteQuestion = async (id) => {
    try {
      await api.deleteQuestion(id);
      const data = await api.fetchQuestions();
      setQuestions(data);
    } catch (error) {
      console.error('Error deleting question:', error);
      toast.error('Erro ao deletar questão');
    }
  };

  const updateQuestionDifficulty = async (id, difficulty) => {
    try {
      await api.updateQuestion(id, { difficulty });
      const data = await api.fetchQuestions();
      setQuestions(data);
      // Atualizar também a questão que está sendo resolvida, se for a mesma
      if (questionToSolve && questionToSolve.id === id) {
        const updated = data.find(q => q.id === id);
        if (updated) setQuestionToSolve(updated);
      }
    } catch (error) {
      console.error('Error updating question difficulty:', error);
    }
  };

  const updateQuestion = async (updatedQuestion) => {
    try {
      await api.updateQuestion(updatedQuestion.id, updatedQuestion);
      const data = await api.fetchQuestions();
      setQuestions(data);
      // Se a questão sendo resolvida for atualizada, atualiza também o estado
      if (questionToSolve && questionToSolve.id === updatedQuestion.id) {
        const updated = data.find(q => q.id === updatedQuestion.id);
        if (updated) setQuestionToSolve(updated);
      }
    } catch (error) {
      console.error('Error updating question:', error);
      toast.error('Erro ao atualizar questão');
    }
  };

  const updateQuestionStats = async (id, isCorrect) => {
    try {
      const question = questions.find(q => q.id === id);
      if (question) {
        const newAttempts = (question.attempts || 0) + 1;
        const newCorrect = (question.correct || 0) + (isCorrect ? 1 : 0);
        
        console.log('Atualizando estatísticas da questão:', {
          id,
          isCorrect,
          attempts: question.attempts,
          newAttempts,
          correct: question.correct,
          newCorrect
        });
        
        await api.updateQuestion(id, {
          attempts: newAttempts,
          correct: newCorrect,
          lastAttemptCorrect: isCorrect,
        });
        const data = await api.fetchQuestions();
        setQuestions(data);
        
        // Atualizar também a questão que está sendo resolvida
        if (questionToSolve && questionToSolve.id === id) {
          const updated = data.find(q => q.id === id);
          if (updated) setQuestionToSolve(updated);
        }
      } else {
        console.error('Questão não encontrada para atualizar:', id);
      }
    } catch (error) {
      console.error('Error updating question stats:', error);
    }
  };

  const handleSolveQuestion = (question) => {
    setQuestionToSolve(question);
    setCurrentView('solve');
  };

  const handleEditQuestion = (question) => {
    // Navegar para o gerenciador de questões e abrir a questão para edição
    setCurrentView('question-manager');
    // Adicionar um parâmetro para indicar qual questão deve ser editada
    // Isso será implementado no QuestionManager
    sessionStorage.setItem('editQuestionId', question.id);
  };

  const handleEditQuestionsWithoutOptions = () => {
    setShowNoOptionsAlert(false);
    setCurrentView('question-manager');
    // Marcar para filtrar apenas questões sem alternativas
    sessionStorage.setItem('filterNoOptions', 'true');
  };

  const handleNextQuestion = (currentQuestion) => {
    const allQuestions = filteredQuestions.length > 0 || selectedSubjects.length > 0 || selectedYears.length > 0 || selectedDifficulties.length > 0
      ? filteredQuestions 
      : questions;
    
    const questionsWithOptions = allQuestions.filter(q => q.options && q.options.length > 0);
    const currentIndex = questionsWithOptions.findIndex(q => q.id === currentQuestion.id);
    
    if (currentIndex < questionsWithOptions.length - 1) {
      setQuestionToSolve(questionsWithOptions[currentIndex + 1]);
    } else {
      // Se for a última, volta para a lista
      handleBackToList();
    }
  };

  const handleBackToList = () => {
    setCurrentView('list');
    setQuestionToSolve(null);
    setFlashcardsToStudy([]);
  };

  const handleStartFlashcards = (flashcards) => {
    if (flashcards.length === 0) {
      toast.warning('Nenhum flashcard disponível para estudar!');
      return;
    }
    setFlashcardsToStudy(flashcards);
    setCurrentView('flashcard');
  };

  const handleUpdateFlashcard = async (updatedFlashcard) => {
    try {
      await api.updateFlashcard(updatedFlashcard.id, updatedFlashcard);
      
      // Atualizar também no estado se necessário
      if (flashcardsToStudy.some(card => card.id === updatedFlashcard.id)) {
        setFlashcardsToStudy(prev => 
          prev.map(card => 
            card.id === updatedFlashcard.id ? updatedFlashcard : card
          )
        );
      }
      
      // Rastrear flashcards resolvidos por dia
      if (updatedFlashcard.lastReviewed) {
        const today = new Date(updatedFlashcard.lastReviewed).toISOString().split('T')[0];
        await api.createFlashcardActivity(today);
      }
    } catch (error) {
      console.error('Error updating flashcard:', error);
    }
  };

  const handleOpenFlashcardManager = () => {
    setCurrentView('flashcard-manager');
  };

  const handleStartExam = (questionsForExam = null) => {
    const examQs = questionsForExam || filteredQuestions.filter(q => q.options && q.options.length > 0);
    if (examQs.length === 0) {
      toast.warning('Nenhuma questão com alternativas encontrada nos filtros selecionados!');
      return;
    }
    setExamQuestions(examQs);
    setCurrentView('exam');
  };

  const handleOpenExamFilterSidebar = () => {
    setShowExamFilterSidebar(true);
  };


  const clearAllQuestions = async () => {
    if (window.confirm('Tem certeza que deseja limpar todas as questões? Isso também resetará seu tempo de estudo e streak.')) {
      try {
        await api.deleteAllQuestions();
        setQuestions([]);
        toast.success('Todas as questões foram removidas com sucesso');
      } catch (error) {
        console.error('Error clearing questions:', error);
        toast.error('Erro ao limpar questões');
      }
    }
  };

  // Obter assuntos e anos únicos
  const subjects = [...new Set(questions.map((q) => q.subject))].sort();
  const years = [...new Set(questions.map((q) => q.year))].sort((a, b) => b - a);

  const hasActiveFilters = selectedSubjects.length > 0 || selectedYears.length > 0 || selectedDifficulties.length > 0 || showOnlyWrong;
  const examQuestionsFromFilters = filteredQuestions.filter(q => q.options && q.options.length > 0);
  
  // Contar questões erradas
  // Uma questão é considerada "errada" se:
  // 1. Foi respondida pelo menos uma vez
  // 2. Tem alternativas válidas
  // 3. A última tentativa foi errada OU nunca foi acertada
  const wrongQuestionsCount = questions.filter(q => {
    if (!q.attempts || q.attempts === 0) return false;
    if (!q.options || q.options.length === 0) return false;
    
    // Se a última tentativa foi correta, não é mais errada
    if (q.lastAttemptCorrect === true) return false;
    
    const correctCount = q.correct || 0;
    const attemptsCount = q.attempts || 0;
    
    // Se todas as tentativas foram acertos, não é mais errada (para questões antigas sem lastAttemptCorrect)
    if (correctCount === attemptsCount && correctCount > 0) return false;
    
    // Se nunca foi acertada, é errada
    if (correctCount === 0) return true;
    
    // Se tem menos acertos que tentativas, ainda tem erros
    return correctCount < attemptsCount;
  }).length;

  // Obter questões erradas para prova
  const getWrongQuestions = () => {
    return questions.filter(q => {
      if (!q.attempts || q.attempts === 0) return false;
      if (!q.options || q.options.length === 0) return false;
      
      // Se a última tentativa foi correta, não é mais errada
      if (q.lastAttemptCorrect === true) return false;
      
      const correctCount = q.correct || 0;
      const attemptsCount = q.attempts || 0;
      
      // Se todas as tentativas foram acertos, não é mais errada (para questões antigas sem lastAttemptCorrect)
      if (correctCount === attemptsCount && correctCount > 0) return false;
      
      // Se nunca foi acertada, é errada
      if (correctCount === 0) return true;
      
      // Se tem menos acertos que tentativas, ainda tem erros
      return correctCount < attemptsCount;
    });
  };

  const handleStartWrongQuestionsExam = () => {
    const wrongQuestions = getWrongQuestions();
    if (wrongQuestions.length === 0) {
      toast.success('Parabéns! Você não tem questões erradas para revisar. 🎉');
      return;
    }
    setExamQuestions(wrongQuestions);
    setCurrentView('exam');
  };

  const handleNavigate = (view) => {
    setCurrentView(view);
  };

  // Se estiver na view de resolver questão
  if (currentView === 'solve' && questionToSolve) {
    return (
      <div className="app">
        <NavigationSidebar currentView="list" onNavigate={handleNavigate} />
        <div className="main-content with-sidebar">
          <Header onClearAll={clearAllQuestions} questionCount={questions.length} />
          <QuestionSolver
            question={questionToSolve}
            onBack={handleBackToList}
            onSetDifficulty={updateQuestionDifficulty}
            onUpdateStats={updateQuestionStats}
            onNextQuestion={handleNextQuestion}
          />
        </div>
      </div>
    );
  }

  // Se estiver na view de prova
  if (currentView === 'exam') {
    return (
      <div className="app">
        <NavigationSidebar currentView="list" onNavigate={handleNavigate} />
        <div className="main-content with-sidebar">
          <Header onClearAll={clearAllQuestions} questionCount={questions.length} />
          <ExamMode
            questions={examQuestions}
            onBack={handleBackToList}
            onSetDifficulty={updateQuestionDifficulty}
            onUpdateStats={updateQuestionStats}
          />
        </div>
      </div>
    );
  }

  // Se estiver na view de flashcards
  if (currentView === 'flashcard') {
    return (
      <div className="app">
        <NavigationSidebar currentView="flashcard-manager" onNavigate={handleNavigate} />
        <div className="main-content with-sidebar">
          <FlashcardMode
            flashcards={flashcardsToStudy}
            onBack={() => setCurrentView('flashcard-manager')}
            onUpdateFlashcard={handleUpdateFlashcard}
          />
        </div>
      </div>
    );
  }

  // Se estiver na view de gerenciar flashcards
  if (currentView === 'flashcard-manager') {
    return (
      <div className="app">
        <NavigationSidebar currentView="flashcard-manager" onNavigate={handleNavigate} />
        <div className="main-content with-sidebar">
          <FlashcardManager
            onStartStudy={handleStartFlashcards}
            onBack={handleBackToList}
          />
        </div>
      </div>
    );
  }

  // Se estiver na view de gerenciar estudos
  if (currentView === 'study-manager') {
    return (
      <div className="app">
        <NavigationSidebar currentView="study-manager" onNavigate={handleNavigate} />
        <div className="main-content with-sidebar">
          <StudyManager onBack={handleBackToList} onNavigate={handleNavigate} />
        </div>
      </div>
    );
  }

  // Se estiver na view de gerenciar questões
  if (currentView === 'question-manager') {
    return (
      <div className="app">
        <NavigationSidebar currentView="list" onNavigate={handleNavigate} />
        <div className="main-content with-sidebar">
          <QuestionManager
            questions={questions}
            onUpdate={updateQuestion}
            onDelete={deleteQuestion}
            onBack={handleBackToList}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <Toaster position="top-right" richColors />
      <NavigationSidebar currentView={currentView} onNavigate={handleNavigate} />
      
      <div className="main-content with-sidebar">
        <Header onClearAll={clearAllQuestions} questionCount={questions.length} />
        
        {/* Pop-up de alerta para questões sem alternativas */}
        {showNoOptionsAlert && (
          <NoOptionsAlert
            count={noOptionsCount}
            onEdit={handleEditQuestionsWithoutOptions}
            onClose={() => setShowNoOptionsAlert(false)}
          />
        )}
        
        <div className="container">
        {questions.length === 0 ? (
          <div className="empty-state-page">
            <div className="empty-state-content">
              <h1>📚 Bem-vindo ao Banco de Questões!</h1>
              <p>Comece adicionando questões ao seu banco de dados.</p>
              <p>Você pode importar de um PDF/DOCX ou adicionar questões diretamente.</p>
              
              <div className="empty-state-actions">
                <button 
                  className="btn btn-primary"
                  onClick={() => setShowAddForm(true)}
                >
                  ➕ Adicionar Questão
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Card de Revisão de Questões Erradas */}
            {wrongQuestionsCount > 0 && (
              <div className="wrong-questions-card">
                <div className="wrong-questions-content">
                  <div className="wrong-questions-info">
                    <h3>🔄 Revisar Questões Erradas</h3>
                    <p>Você tem <strong>{wrongQuestionsCount}</strong> questão{wrongQuestionsCount !== 1 ? 'ões' : ''} que foram respondidas incorretamente.</p>
                    <p className="wrong-questions-hint">Revise e pratique essas questões para melhorar seu desempenho!</p>
                  </div>
                  <button 
                    className="btn btn-wrong-questions-large"
                    onClick={handleStartWrongQuestionsExam}
                  >
                    Iniciar Revisão
                  </button>
                </div>
              </div>
            )}

            <Dashboard questions={questions} />
            
            <div className="actions">
              <button 
                className="btn btn-secondary"
                onClick={() => setShowAddForm(!showAddForm)}
              >
                {showAddForm ? 'Cancelar' : 'Adicionar Questão'}
              </button>
            </div>
          </>
        )}

        {showAddForm && (
          <AddQuestionForm
            onAdd={addQuestion}
            onClose={() => {
              setShowAddForm(false);
              setShowUploader(false);
            }}
            onShowUploader={() => setShowUploader(!showUploader)}
            showUploader={showUploader}
            pdfUploader={
              showUploader ? (
                <PDFUploader 
                  onQuestionsExtracted={addQuestions}
                  onClose={() => setShowUploader(false)}
                />
              ) : null
            }
          />
        )}

        {questions.length > 0 && (
          <div className="stats">
            <p>Total de questões: <strong>{questions.length}</strong></p>
            {hasActiveFilters && (
              <p>Questões filtradas: <strong>{filteredQuestions.length}</strong></p>
            )}
          </div>
        )}
        
        {/* Botão flutuante de criar prova */}
        {questions.length > 0 && (
          <button 
            className="floating-create-exam-btn"
            onClick={handleOpenExamFilterSidebar}
            title="Criar nova prova"
          >
            📝
            <span className="tooltip-text">Criar nova prova</span>
          </button>
        )}

        {/* Sidebar de filtros para criar prova */}
        <ExamFilterSidebar
          isOpen={showExamFilterSidebar}
          onClose={() => setShowExamFilterSidebar(false)}
          subjects={subjects}
          years={years}
          questions={questions}
          onStartExam={handleStartExam}
        />

        {questions.length > 0 && (
          <div className="filters-section">
            <button
              className="toggle-filters-btn"
              onClick={() => setShowFilters(!showFilters)}
            >
              {showFilters ? '▼ Ocultar Filtros' : '▶ Mostrar Filtros'}
              {(selectedSubjects.length > 0 || selectedYears.length > 0 || selectedDifficulties.length > 0) && (
                <span className="filter-badge">{selectedSubjects.length + selectedYears.length + selectedDifficulties.length}</span>
              )}
            </button>
            {showFilters && (
              <Filters
                subjects={subjects}
                years={years}
                selectedSubjects={selectedSubjects}
                selectedYears={selectedYears}
                selectedDifficulties={selectedDifficulties}
                showOnlyWrong={showOnlyWrong}
                wrongQuestionsCount={wrongQuestionsCount}
                onSubjectsChange={setSelectedSubjects}
                onYearsChange={setSelectedYears}
                onDifficultiesChange={setSelectedDifficulties}
                onShowOnlyWrongChange={setShowOnlyWrong}
              />
            )}
          </div>
        )}

        <QuestionList 
          questions={filteredQuestions.length > 0 || selectedSubjects.length > 0 || selectedYears.length > 0 || selectedDifficulties.length > 0
            ? filteredQuestions 
            : questions}
          onDelete={deleteQuestion}
          onSetDifficulty={updateQuestionDifficulty}
          onSolve={handleSolveQuestion}
          onEdit={handleEditQuestion}
        />
        </div>
      </div>
    </div>
  );
}

export default App;

