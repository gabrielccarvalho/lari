import { useState } from 'react';
import { toast } from 'sonner';
import './ExamSidebar.css';

function ExamSidebar({ 
  subjects, 
  years, 
  questions,
  onStartExam,
  isOpen,
  onToggle 
}) {
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [selectedYears, setSelectedYears] = useState([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState([]);
  const [showOnlyWrong, setShowOnlyWrong] = useState(false);

  const difficulties = ['Fácil', 'Médio', 'Difícil'];
  
  // Contar questões erradas
  const wrongQuestionsCount = questions.filter(q => 
    q.attempts && q.attempts > 0 && (q.correct || 0) < q.attempts && q.options && q.options.length > 0
  ).length;

  const toggleSubject = (subject) => {
    if (selectedSubjects.includes(subject)) {
      setSelectedSubjects(selectedSubjects.filter(s => s !== subject));
    } else {
      setSelectedSubjects([...selectedSubjects, subject]);
    }
  };

  const toggleYear = (year) => {
    if (selectedYears.includes(year)) {
      setSelectedYears(selectedYears.filter(y => y !== year));
    } else {
      setSelectedYears([...selectedYears, year]);
    }
  };

  const toggleDifficulty = (difficulty) => {
    if (selectedDifficulties.includes(difficulty)) {
      setSelectedDifficulties(selectedDifficulties.filter(d => d !== difficulty));
    } else {
      setSelectedDifficulties([...selectedDifficulties, difficulty]);
    }
  };

  const clearAllFilters = () => {
    setSelectedSubjects([]);
    setSelectedYears([]);
    setSelectedDifficulties([]);
    setShowOnlyWrong(false);
  };

  const getFilteredQuestions = () => {
    let filtered = questions.filter(q => q.options && q.options.length > 0);

    if (selectedSubjects.length > 0) {
      filtered = filtered.filter(q => selectedSubjects.includes(q.subject));
    }

    if (selectedYears.length > 0) {
      filtered = filtered.filter(q => selectedYears.includes(q.year));
    }

    if (selectedDifficulties.length > 0) {
      filtered = filtered.filter(q => selectedDifficulties.includes(q.difficulty));
    }

    // Filtrar apenas questões erradas
    if (showOnlyWrong) {
      filtered = filtered.filter(q => {
        return q.attempts && q.attempts > 0 && (q.correct || 0) < q.attempts;
      });
    }

    return filtered;
  };

  const filteredQuestions = getFilteredQuestions();
  const hasFilters = selectedSubjects.length > 0 || selectedYears.length > 0 || selectedDifficulties.length > 0 || showOnlyWrong;

  const handleStartExam = () => {
    if (filteredQuestions.length === 0) {
      toast.warning('Nenhuma questão encontrada com os filtros selecionados!');
      return;
    }
    onStartExam(filteredQuestions);
  };

  return (
    <>
      <button className={`sidebar-toggle ${isOpen ? 'open' : ''}`} onClick={onToggle}>
        {isOpen ? '✕' : '📝'}
        <span className="toggle-text">{isOpen ? 'Fechar' : 'Criar Prova'}</span>
      </button>

      <div className={`exam-sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h2>🎯 Criar Prova</h2>
          <p>Selecione os filtros para montar sua prova personalizada</p>
        </div>

        <div className="sidebar-content">
          {subjects.length > 0 && (
            <div className="filter-section">
              <h3>📚 Assuntos</h3>
              <div className="filter-options">
                {subjects.map(subject => (
                  <label key={subject} className="filter-checkbox">
                    <input
                      type="checkbox"
                      checked={selectedSubjects.includes(subject)}
                      onChange={() => toggleSubject(subject)}
                    />
                    <span className="checkbox-label">{subject}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {years.length > 0 && (
            <div className="filter-section">
              <h3>📅 Anos</h3>
              <div className="filter-options">
                {years.map(year => (
                  <label key={year} className="filter-checkbox">
                    <input
                      type="checkbox"
                      checked={selectedYears.includes(year)}
                      onChange={() => toggleYear(year)}
                    />
                    <span className="checkbox-label">{year}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="filter-section">
            <h3>⭐ Dificuldade</h3>
            <div className="filter-options">
              {difficulties.map(difficulty => (
                <label key={difficulty} className="filter-checkbox">
                  <input
                    type="checkbox"
                    checked={selectedDifficulties.includes(difficulty)}
                    onChange={() => toggleDifficulty(difficulty)}
                  />
                  <span className={`checkbox-label difficulty-${difficulty.toLowerCase()}`}>
                    {difficulty}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {wrongQuestionsCount > 0 && (
            <div className="filter-section">
              <h3>📊 Status</h3>
              <div className="filter-options">
                <label className="filter-checkbox">
                  <input
                    type="checkbox"
                    checked={showOnlyWrong}
                    onChange={() => setShowOnlyWrong(!showOnlyWrong)}
                  />
                  <span className="checkbox-label wrong-questions">
                    ❌ Apenas Questões Erradas ({wrongQuestionsCount})
                  </span>
                </label>
              </div>
            </div>
          )}

          {hasFilters && (
            <button className="clear-filters-btn" onClick={clearAllFilters}>
              Limpar Filtros
            </button>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="questions-count">
            <span className="count-number">{filteredQuestions.length}</span>
            <span className="count-label">
              questão{filteredQuestions.length !== 1 ? 'ões' : ''} encontrada{filteredQuestions.length !== 1 ? 's' : ''}
            </span>
          </div>
          
          <button 
            className="start-exam-btn"
            onClick={handleStartExam}
            disabled={filteredQuestions.length === 0}
          >
            🚀 Iniciar Prova
          </button>
        </div>
      </div>

      {isOpen && <div className="sidebar-overlay" onClick={onToggle} />}
    </>
  );
}

export default ExamSidebar;

