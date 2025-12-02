import { useState, useEffect } from 'react';
import Header from './components/Header';
import Filters from './components/Filters';
import QuestionList from './components/QuestionList';
import PDFUploader from './components/PDFUploader';
import AddQuestionForm from './components/AddQuestionForm';
import QuestionSolver from './components/QuestionSolver';
import ExamMode from './components/ExamMode';
import ExamSidebar from './components/ExamSidebar';
import Dashboard from './components/Dashboard';
import StatsSidebar from './components/StatsSidebar';
import './App.css';

function App() {
  const [questions, setQuestions] = useState([]);
  const [filteredQuestions, setFilteredQuestions] = useState([]);
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [selectedYears, setSelectedYears] = useState([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState([]);
  const [showOnlyWrong, setShowOnlyWrong] = useState(false);
  const [showUploader, setShowUploader] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [currentView, setCurrentView] = useState('list'); // 'list', 'solve' ou 'exam'
  const [questionToSolve, setQuestionToSolve] = useState(null);
  const [examQuestions, setExamQuestions] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Carregar questões do localStorage
  useEffect(() => {
    const saved = localStorage.getItem('questions');
    if (saved) {
      setQuestions(JSON.parse(saved));
    }
  }, []);

  // Salvar questões no localStorage
  useEffect(() => {
    if (questions.length > 0) {
      localStorage.setItem('questions', JSON.stringify(questions));
    }
  }, [questions]);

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

  const addQuestions = (newQuestions) => {
    setQuestions((prev) => [...prev, ...newQuestions]);
  };

  const addQuestion = (question) => {
    const newQuestion = {
      ...question,
      id: Date.now() + Math.random(),
    };
    setQuestions((prev) => [...prev, newQuestion]);
  };

  const deleteQuestion = (id) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const updateQuestionDifficulty = (id, difficulty) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, difficulty } : q))
    );
  };

  const updateQuestionStats = (id, isCorrect) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id === id) {
          return {
            ...q,
            attempts: (q.attempts || 0) + 1,
            correct: (q.correct || 0) + (isCorrect ? 1 : 0),
            lastAttemptDate: new Date().toISOString().split('T')[0],
          };
        }
        return q;
      })
    );
  };

  const handleSolveQuestion = (question) => {
    setQuestionToSolve(question);
    setCurrentView('solve');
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
  };

  const handleStartExam = () => {
    const examQs = filteredQuestions.filter(q => q.options && q.options.length > 0);
    if (examQs.length === 0) {
      alert('Nenhuma questão com alternativas encontrada nos filtros selecionados!');
      return;
    }
    setExamQuestions(examQs);
    setCurrentView('exam');
  };

  const handleStartExamFromSidebar = (questionsForExam) => {
    setExamQuestions(questionsForExam);
    setSidebarOpen(false);
    setCurrentView('exam');
  };

  const clearAllQuestions = () => {
    if (window.confirm('Tem certeza que deseja limpar todas as questões?')) {
      setQuestions([]);
      localStorage.removeItem('questions');
    }
  };

  // Obter assuntos e anos únicos
  const subjects = [...new Set(questions.map((q) => q.subject))].sort();
  const years = [...new Set(questions.map((q) => q.year))].sort((a, b) => b - a);

  const hasActiveFilters = selectedSubjects.length > 0 || selectedYears.length > 0 || selectedDifficulties.length > 0 || showOnlyWrong;
  const examQuestionsFromFilters = filteredQuestions.filter(q => q.options && q.options.length > 0);
  
  // Contar questões erradas
  const wrongQuestionsCount = questions.filter(q => 
    q.attempts && q.attempts > 0 && (q.correct || 0) < q.attempts
  ).length;

  // Se estiver na view de resolver questão
  if (currentView === 'solve' && questionToSolve) {
    return (
      <div className="app">
        <Header onClearAll={clearAllQuestions} questionCount={questions.length} />
        <QuestionSolver
          question={questionToSolve}
          onBack={handleBackToList}
          onSetDifficulty={updateQuestionDifficulty}
          onUpdateStats={updateQuestionStats}
          onNextQuestion={handleNextQuestion}
        />
      </div>
    );
  }

  // Se estiver na view de prova
  if (currentView === 'exam') {
    return (
      <div className="app">
        <Header onClearAll={clearAllQuestions} questionCount={questions.length} />
        <ExamMode
          questions={examQuestions}
          onBack={handleBackToList}
          onSetDifficulty={updateQuestionDifficulty}
          onUpdateStats={updateQuestionStats}
        />
      </div>
    );
  }

  // Sidebar sempre visível na lista
  const showSidebar = currentView === 'list' && questions.length > 0;

  return (
    <div className="app">
      <Header onClearAll={clearAllQuestions} questionCount={questions.length} />
      
      {currentView === 'list' && questions.length > 0 && (
        <StatsSidebar
          questions={questions}
          onStartExam={handleStartExamFromSidebar}
          onFilterBySubject={(subject) => {
            setSelectedSubjects([subject]);
            setShowFilters(true);
          }}
        />
      )}
      
      {showSidebar && (
        <ExamSidebar
          subjects={subjects}
          years={years}
          questions={questions}
          onStartExam={handleStartExamFromSidebar}
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
        />
      )}
      
      <div className={`container ${currentView === 'list' && questions.length > 0 ? 'with-stats-sidebar' : ''}`}>
        <Dashboard questions={questions} />
        
        <div className="actions">
          <button 
            className="btn btn-primary"
            onClick={() => setShowUploader(!showUploader)}
          >
            {showUploader ? 'Fechar Upload' : 'Importar PDF'}
          </button>
          <button 
            className="btn btn-secondary"
            onClick={() => setShowAddForm(!showAddForm)}
          >
            {showAddForm ? 'Cancelar' : 'Adicionar Questão'}
          </button>
        </div>

        {showUploader && (
          <PDFUploader 
            onQuestionsExtracted={addQuestions}
            onClose={() => setShowUploader(false)}
          />
        )}

        {showAddForm && (
          <AddQuestionForm
            onAdd={addQuestion}
            onClose={() => setShowAddForm(false)}
          />
        )}

        <div className="stats">
          <p>Total de questões: <strong>{questions.length}</strong></p>
          {hasActiveFilters && (
            <>
              <p>Questões filtradas: <strong>{filteredQuestions.length}</strong></p>
              {examQuestionsFromFilters.length > 0 && (
                <button className="btn btn-exam" onClick={handleStartExam}>
                  📝 Iniciar Prova com {examQuestionsFromFilters.length} questão{examQuestionsFromFilters.length !== 1 ? 'ões' : ''}
                </button>
              )}
            </>
          )}
        </div>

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
        />
      </div>
    </div>
  );
}

export default App;

