import { useState, useEffect } from 'react';
import './QuestionSolver.css';

function QuestionSolver({ question, onBack, onSetDifficulty, onUpdateStats, onNextQuestion }) {
  const [selectedOption, setSelectedOption] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [showDifficultyMenu, setShowDifficultyMenu] = useState(false);
  const [eliminatedOptions, setEliminatedOptions] = useState([]);
  const [hasDifficulty, setHasDifficulty] = useState(question.difficulty ? true : false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [startTime, setStartTime] = useState(Date.now());

  // Atualizar estado quando a questão mudar
  useEffect(() => {
    setHasDifficulty(question.difficulty ? true : false);
    setSelectedOption(null);
    setShowResult(false);
    setIsCorrect(false);
    setShowDifficultyMenu(false);
    setEliminatedOptions([]);
    setShowExplanation(false);
    setStartTime(Date.now());
  }, [question.id]);

  const handleConfirm = () => {
    if (selectedOption === null) {
      alert('Selecione uma alternativa antes de confirmar!');
      return;
    }

    // Verifica se a resposta está correta
    // A resposta pode ser a letra (A, B, C) ou o texto da alternativa
    const selectedLetter = String.fromCharCode(65 + selectedOption);
    const selectedText = question.options[selectedOption];
    
    const correct = 
      question.answer === selectedLetter ||
      question.answer === selectedLetter.toLowerCase() ||
      question.answer === selectedText ||
      question.answer === `${selectedLetter})` ||
      question.answer === `${selectedLetter.toLowerCase()})`;

    setIsCorrect(correct);
    setShowResult(true);
    
    // Calcular tempo gasto na questão
    const timeSpent = Math.floor((Date.now() - startTime) / 1000);
    
    // Salvar tempo total de estudo no localStorage
    const savedTime = localStorage.getItem('totalStudyTime');
    const currentTotal = savedTime ? parseInt(savedTime) : 0;
    const newTotal = currentTotal + timeSpent;
    localStorage.setItem('totalStudyTime', newTotal.toString());
    
    // Atualizar streak de dias consecutivos
    updateStudyStreak();
    
    // Atualiza estatísticas
    if (onUpdateStats) {
      onUpdateStats(question.id, correct);
    }
  };

  // Atualizar streak de dias consecutivos
  const updateStudyStreak = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split('T')[0];
    
    const lastStudyDate = localStorage.getItem('lastStudyDate');
    const currentStreak = localStorage.getItem('studyStreak');
    let streak = currentStreak ? parseInt(currentStreak) : 0;
    
    if (!lastStudyDate) {
      // Primeira vez estudando
      streak = 1;
    } else {
      const lastDate = new Date(lastStudyDate);
      lastDate.setHours(0, 0, 0, 0);
      const daysDiff = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));
      
      if (daysDiff === 0) {
        // Estudou hoje - mantém o streak
        // Não incrementa se já estudou hoje
      } else if (daysDiff === 1) {
        // Estudou ontem - incrementa o streak
        streak += 1;
      } else {
        // Passou mais de 1 dia - reseta o streak
        streak = 1;
      }
    }
    
    localStorage.setItem('lastStudyDate', todayStr);
    localStorage.setItem('studyStreak', streak.toString());
  };

  const handleReset = () => {
    setSelectedOption(null);
    setShowResult(false);
    setIsCorrect(false);
    setShowDifficultyMenu(false);
    setEliminatedOptions([]);
    setHasDifficulty(question.difficulty ? true : false);
  };

  const handleEliminateOption = (index) => {
    if (showResult) return; // Não pode eliminar após confirmar
    
    if (eliminatedOptions.includes(index)) {
      // Se já está eliminada, remove da lista (desfaz eliminação)
      setEliminatedOptions(eliminatedOptions.filter(i => i !== index));
    } else {
      // Adiciona à lista de eliminadas
      setEliminatedOptions([...eliminatedOptions, index]);
    }
  };

  const handleSetDifficulty = (difficulty) => {
    if (onSetDifficulty) {
      onSetDifficulty(question.id, difficulty);
    }
    setHasDifficulty(true);
    setShowDifficultyMenu(false);
  };

  const handleNext = () => {
    if (onNextQuestion) {
      onNextQuestion(question);
    } else {
      onBack();
    }
  };

  return (
    <div className="question-solver">
      <div className="solver-header">
        <button className="back-btn" onClick={onBack}>
          ← Voltar
        </button>
        <div className="question-info">
          <span className="badge subject">{question.subject}</span>
          <span className="badge year">{question.year}</span>
          {question.source && (
            <span className="badge source">{question.source}</span>
          )}
        </div>
      </div>

      <div className="solver-content">
        <div className="question-text">
          <h2>Questão</h2>
          <p>{question.text}</p>
        </div>

        {question.options && question.options.length > 0 ? (
          <div className="options-container">
            <h3>Alternativas</h3>
            {question.options.map((option, idx) => (
              <div key={idx} className="option-wrapper">
                <button
                  className={`option-btn ${selectedOption === idx ? 'selected' : ''} ${
                    eliminatedOptions.includes(idx) ? 'eliminated' : ''
                  } ${
                    showResult
                      ? selectedOption === idx
                        ? isCorrect
                          ? 'correct'
                          : 'incorrect'
                        : ''
                      : ''
                  }`}
                  onClick={() => !showResult && !eliminatedOptions.includes(idx) && setSelectedOption(idx)}
                  disabled={showResult}
                >
                  <span className="option-letter">{String.fromCharCode(65 + idx)}</span>
                  <span className="option-text">{option}</span>
                </button>
                {!showResult && (
                  <button
                    className={`eliminate-btn ${eliminatedOptions.includes(idx) ? 'active' : ''}`}
                    onClick={() => handleEliminateOption(idx)}
                    title={eliminatedOptions.includes(idx) ? 'Desfazer eliminação' : 'Eliminar alternativa'}
                  >
                    ✂️
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="no-options">
            <p>Esta questão não possui alternativas cadastradas.</p>
            {question.answer && (
              <div className="answer-box">
                <strong>Resposta:</strong> {question.answer}
              </div>
            )}
          </div>
        )}

        {!showResult && question.options && question.options.length > 0 && (
          <button className="confirm-btn" onClick={handleConfirm}>
            Confirmar Resposta
          </button>
        )}

        {showResult && (
          <div className={`result-box ${isCorrect ? 'correct' : 'incorrect'}`}>
            <div className="result-icon">
              {isCorrect ? '✓' : '✗'}
            </div>
            <h3>{isCorrect ? 'Parabéns! Você acertou!' : 'Ops! Você errou!'}</h3>
            {question.answer && (
              <p className="correct-answer">
                Resposta correta: <strong>{question.answer}</strong>
              </p>
            )}

            {!isCorrect && (
              <div className="explanation-section">
                <button 
                  className="explain-btn"
                  onClick={() => setShowExplanation(!showExplanation)}
                >
                  {showExplanation ? '👁️ Ocultar Explicação' : '💡 Explicar Erro'}
                </button>
                
                {showExplanation && (
                  <div className="explanation-box">
                    {question.explanation ? (
                      <div className="explanation-content">
                        <h4>Explicação:</h4>
                        <p>{question.explanation}</p>
                      </div>
                    ) : (
                      <div className="no-explanation">
                        <p>📝 Esta questão ainda não possui explicação cadastrada.</p>
                        <p>Você pode adicionar uma explicação ao editar a questão na lista principal.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            
            <div className="result-actions">
              <button className="retry-btn" onClick={handleReset}>
                Tentar Novamente
              </button>
              
              <div className="result-actions-right">
              {!hasDifficulty && (
                <div className="difficulty-selector">
                  <button
                    className="rate-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowDifficultyMenu(!showDifficultyMenu);
                    }}
                  >
                    Avaliar Dificuldade
                  </button>
                  {showDifficultyMenu && (
                    <>
                      <div 
                        className="menu-overlay"
                        onClick={() => setShowDifficultyMenu(false)}
                      />
                      <div className="difficulty-menu">
                        <button
                          className="difficulty-option easy"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSetDifficulty('Fácil');
                          }}
                        >
                          😊 Fácil
                        </button>
                        <button
                          className="difficulty-option medium"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSetDifficulty('Médio');
                          }}
                        >
                          😐 Médio
                        </button>
                        <button
                          className="difficulty-option hard"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSetDifficulty('Difícil');
                          }}
                        >
                          😰 Difícil
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
              
                <button className="next-btn" onClick={handleNext}>
                  Próxima Questão →
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default QuestionSolver;

