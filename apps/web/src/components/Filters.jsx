import './Filters.css';

function Filters({
  subjects,
  years,
  selectedSubjects,
  selectedYears,
  selectedDifficulties,
  showOnlyWrong,
  wrongQuestionsCount,
  onSubjectsChange,
  onYearsChange,
  onDifficultiesChange,
  onShowOnlyWrongChange,
}) {
  const toggleSubject = (subject) => {
    if (selectedSubjects.includes(subject)) {
      onSubjectsChange(selectedSubjects.filter((s) => s !== subject));
    } else {
      onSubjectsChange([...selectedSubjects, subject]);
    }
  };

  const toggleYear = (year) => {
    if (selectedYears.includes(year)) {
      onYearsChange(selectedYears.filter((y) => y !== year));
    } else {
      onYearsChange([...selectedYears, year]);
    }
  };

  const toggleDifficulty = (difficulty) => {
    if (selectedDifficulties.includes(difficulty)) {
      onDifficultiesChange(selectedDifficulties.filter((d) => d !== difficulty));
    } else {
      onDifficultiesChange([...selectedDifficulties, difficulty]);
    }
  };

  const clearFilters = () => {
    onSubjectsChange([]);
    onYearsChange([]);
    onDifficultiesChange([]);
    onShowOnlyWrongChange(false);
  };

  const hasActiveFilters = selectedSubjects.length > 0 || selectedYears.length > 0 || selectedDifficulties.length > 0 || showOnlyWrong;
  const difficulties = ['Fácil', 'Médio', 'Difícil'];

  return (
    <div className="filters">
      <div className="filters-header">
        <h2>Filtros</h2>
        {hasActiveFilters && (
          <button className="clear-filters" onClick={clearFilters}>
            Limpar Filtros
          </button>
        )}
      </div>

      {subjects.length > 0 && (
        <div className="filter-group">
          <h3>Assuntos</h3>
          <div className="filter-chips">
            {subjects.map((subject) => (
              <button
                key={subject}
                className={`chip ${selectedSubjects.includes(subject) ? 'active' : ''}`}
                onClick={() => toggleSubject(subject)}
              >
                {subject}
              </button>
            ))}
          </div>
        </div>
      )}

      {years.length > 0 && (
        <div className="filter-group">
          <h3>Anos</h3>
          <div className="filter-chips">
            {years.map((year) => (
              <button
                key={year}
                className={`chip ${selectedYears.includes(year) ? 'active' : ''}`}
                onClick={() => toggleYear(year)}
              >
                {year}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="filter-group">
        <h3>Dificuldade</h3>
        <div className="filter-chips">
          {difficulties.map((difficulty) => (
            <button
              key={difficulty}
              className={`chip difficulty-${difficulty.toLowerCase()} ${selectedDifficulties.includes(difficulty) ? 'active' : ''}`}
              onClick={() => toggleDifficulty(difficulty)}
            >
              {difficulty}
            </button>
          ))}
        </div>
      </div>

      {wrongQuestionsCount > 0 && (
        <div className="filter-group">
          <h3>Status</h3>
          <div className="filter-chips">
            <button
              className={`chip wrong-questions ${showOnlyWrong ? 'active' : ''}`}
              onClick={() => onShowOnlyWrongChange(!showOnlyWrong)}
            >
              ❌ Questões Erradas ({wrongQuestionsCount})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Filters;

