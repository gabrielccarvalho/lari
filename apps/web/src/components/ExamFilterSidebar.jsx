import { useState } from 'react';
import { toast } from 'sonner';
import './ExamFilterSidebar.css';

function ExamFilterSidebar({ 
  isOpen, 
  onClose, 
  subjects, 
  years, 
  questions,
  onStartExam 
}) {
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [selectedYears, setSelectedYears] = useState([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState([]);
  const [showOnlyWrong, setShowOnlyWrong] = useState(false);

  // Calcular questões disponíveis com os filtros
  const getFilteredQuestions = () => {
    let filtered = [...questions].filter(q => q.options && q.options.length > 0);

    if (selectedSubjects.length > 0) {
      filtered = filtered.filter(q => selectedSubjects.includes(q.subject));
    }

    if (selectedYears.length > 0) {
      filtered = filtered.filter(q => selectedYears.includes(q.year));
    }

    if (selectedDifficulties.length > 0) {
      filtered = filtered.filter(q => selectedDifficulties.includes(q.difficulty));
    }

    if (showOnlyWrong) {
      filtered = filtered.filter(q => {
        return q.attempts && q.attempts > 0 && (q.correct || 0) < q.attempts;
      });
    }

    return filtered;
  };

  const filteredCount = getFilteredQuestions().length;

  const handleToggleSubject = (subject) => {
    setSelectedSubjects(prev => 
      prev.includes(subject) 
        ? prev.filter(s => s !== subject)
        : [...prev, subject]
    );
  };

  const handleToggleYear = (year) => {
    setSelectedYears(prev => 
      prev.includes(year) 
        ? prev.filter(y => y !== year)
        : [...prev, year]
    );
  };

  const handleToggleDifficulty = (difficulty) => {
    setSelectedDifficulties(prev => 
      prev.includes(difficulty) 
        ? prev.filter(d => d !== difficulty)
        : [...prev, difficulty]
    );
  };

  const handleStartExam = () => {
    const filtered = getFilteredQuestions();
    if (filtered.length === 0) {
      toast.warning('Nenhuma questão encontrada com os filtros selecionados!');
      return;
    }
    onStartExam(filtered);
    onClose();
  };

  const handleClearFilters = () => {
    setSelectedSubjects([]);
    setSelectedYears([]);
    setSelectedDifficulties([]);
    setShowOnlyWrong(false);
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="exam-filter-sidebar-overlay" onClick={onClose}></div>
      <div className={`exam-filter-sidebar ${isOpen ? 'open' : ''}`}>
        <div className="exam-filter-sidebar-header">
          <h2>🎯 Criar Nova Prova</h2>
          <button className="close-sidebar-btn" onClick={onClose}>✕</button>
        </div>

        <div className="exam-filter-sidebar-content">
          <div className="filter-section">
            <h3>Assuntos</h3>
            <div className="filter-options">
              {subjects.map(subject => (
                <label key={subject} className="filter-checkbox">
                  <input
                    type="checkbox"
                    checked={selectedSubjects.includes(subject)}
                    onChange={() => handleToggleSubject(subject)}
                  />
                  <span>{subject}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="filter-section">
            <h3>Anos</h3>
            <div className="filter-options">
              {years.map(year => (
                <label key={year} className="filter-checkbox">
                  <input
                    type="checkbox"
                    checked={selectedYears.includes(year)}
                    onChange={() => handleToggleYear(year)}
                  />
                  <span>{year}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="filter-section">
            <h3>Dificuldade</h3>
            <div className="filter-options">
              {['Fácil', 'Médio', 'Difícil'].map(difficulty => (
                <label key={difficulty} className="filter-checkbox">
                  <input
                    type="checkbox"
                    checked={selectedDifficulties.includes(difficulty)}
                    onChange={() => handleToggleDifficulty(difficulty)}
                  />
                  <span>{difficulty}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="filter-section">
            <label className="filter-checkbox">
              <input
                type="checkbox"
                checked={showOnlyWrong}
                onChange={(e) => setShowOnlyWrong(e.target.checked)}
              />
              <span>⚠️ Apenas questões erradas</span>
            </label>
          </div>

          <div className="filter-summary">
            <p className="questions-count">
              <strong>{filteredCount}</strong> questão{filteredCount !== 1 ? 'ões' : ''} disponível{filteredCount !== 1 ? 'eis' : ''}
            </p>
          </div>
        </div>

        <div className="exam-filter-sidebar-footer">
          <button className="btn-clear-filters" onClick={handleClearFilters}>
            Limpar Filtros
          </button>
          <button 
            className="btn-create-exam" 
            onClick={handleStartExam}
            disabled={filteredCount === 0}
          >
            Criar Prova ({filteredCount})
          </button>
        </div>
      </div>
    </>
  );
}

export default ExamFilterSidebar;

