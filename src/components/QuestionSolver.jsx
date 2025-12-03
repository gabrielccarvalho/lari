import { useEffect, useState } from 'react';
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

  // Fechar menu ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showDifficultyMenu && !event.target.closest('.difficulty-selector')) {
        setShowDifficultyMenu(false);
      }
    };

    if (showDifficultyMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showDifficultyMenu]);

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

  // Debug: logar quando showDifficultyMenu mudar
  useEffect(() => {
    console.log('showDifficultyMenu mudou para:', showDifficultyMenu);
  }, [showDifficultyMenu]);

  const handleConfirm = () => {
    if (selectedOption === null) {
      alert('Selecione uma alternativa antes de enviar!');
      return;
    }

    // Verifica se a resposta está correta
    const selectedLetter = String.fromCharCode(65 + selectedOption); // A, B, C, D, E
    
    // Usar correctAnswer (do Prisma) ou answer (compatibilidade com dados antigos)
    const correctAnswer = question.correctAnswer || question.answer;
    
    if (!correctAnswer) {
      console.error('Questão não tem resposta correta definida:', question);
      alert('Erro: Esta questão não tem resposta correta definida.');
      return;
    }
    
    // Normalizar a resposta correta (remover espaços, converter para maiúscula, remover parênteses)
    let normalizedCorrect = String(correctAnswer).trim().toUpperCase().replace(/[()]/g, '');
    const normalizedSelected = selectedLetter.toUpperCase();
    
    // Verificar se está correto
    // A resposta pode estar como "A", "A)", "(A)", ou o índice numérico
    let correct = false;
    
    if (normalizedCorrect === normalizedSelected) {
      // Comparação direta: "A" === "A"
      correct = true;
    } else if (normalizedCorrect.length === 1 && normalizedCorrect.charCodeAt(0) >= 65 && normalizedCorrect.charCodeAt(0) <= 69) {
      // Se é uma letra válida (A-E), verificar se corresponde ao índice
      const correctIndex = normalizedCorrect.charCodeAt(0) - 65;
      correct = correctIndex === selectedOption;
    } else if (!isNaN(normalizedCorrect)) {
      // Se é um número, verificar se corresponde ao índice
      const correctIndex = parseInt(normalizedCorrect);
      correct = correctIndex === selectedOption;
    }

    console.log('Verificação de resposta:', {
      selectedOption,
      selectedLetter,
      correctAnswer,
      normalizedCorrect,
      normalizedSelected,
      correct
    });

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
    
    // Se já estudou hoje, não atualiza o streak novamente
    if (lastStudyDate === todayStr) {
      return; // Já foi atualizado hoje, não precisa atualizar novamente
    }
    
    if (!lastStudyDate) {
      // Primeira vez estudando
      streak = 1;
    } else {
      const lastDate = new Date(lastStudyDate);
      lastDate.setHours(0, 0, 0, 0);
      const daysDiff = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));
      
      if (daysDiff === 1) {
        // Estudou ontem - incrementa o streak
        streak += 1;
      } else if (daysDiff > 1) {
        // Passou mais de 1 dia - reseta o streak
        streak = 1;
      } else {
        // Mesmo dia (não deveria acontecer devido ao return acima, mas por segurança)
        return;
      }
    }
    
    // Só atualiza se for um novo dia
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
    console.log('handleSetDifficulty chamado:', difficulty, question.id);
    if (onSetDifficulty) {
      console.log('Chamando onSetDifficulty');
      onSetDifficulty(question.id, difficulty);
      // Atualizar o estado local imediatamente
      setHasDifficulty(true);
      setShowDifficultyMenu(false);
    } else {
      console.log('onSetDifficulty não está definido');
    }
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
          {question.difficulty && (
            <span className={`badge difficulty difficulty-${question.difficulty}`}>
              {question.difficulty === 'easy' ? '🟢 Fácil' : 
               question.difficulty === 'medium' ? '🟡 Média' : 
               question.difficulty === 'hard' ? '🔴 Difícil' : question.difficulty}
            </span>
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
                  onClick={() => {
                    if (!showResult && !eliminatedOptions.includes(idx)) {
                      setSelectedOption(idx);
                    }
                  }}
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

        {/* Botão Enviar Resposta - aparece quando uma alternativa é selecionada */}
        {(() => {
          const hasOptions = question?.options && question.options.length > 0;
          const hasSelection = selectedOption !== null;
          const shouldShow = !showResult && hasOptions && hasSelection;
          
          // Debug temporário
          if (hasOptions) {
            console.log('Debug botão:', {
              showResult,
              hasOptions,
              hasSelection,
              selectedOption,
              shouldShow
            });
          }
          
          return shouldShow ? (
            <div className="submit-section">
              <button className="confirm-btn" onClick={handleConfirm}>
                Enviar Resposta
              </button>
            </div>
          ) : null;
        })()}

        {showResult && (
          <div className={`result-box ${isCorrect ? 'correct' : 'incorrect'}`}>
            <div className="result-icon">
              {isCorrect ? '✓' : '✗'}
            </div>
            <h3>{isCorrect ? '✅ Parabéns! Você acertou!' : '❌ Ops! Você errou!'}</h3>
            {!isCorrect && (question.correctAnswer || question.answer) && (
              <div className="correct-answer-box">
                <p className="correct-answer-label">Resposta correta:</p>
                <p className="correct-answer-value">
                  <strong>{question.correctAnswer || question.answer}</strong>
                </p>
              </div>
            )}

            {!isCorrect && question.explanation && (
              <div className="explanation-section">
                <div className="explanation-box">
                  <div className="explanation-content">
                    <h4>Explicação:</h4>
                    <p>{question.explanation}</p>
                  </div>
                </div>
              </div>
            )}
            
            <div className="result-actions">
              {!hasDifficulty && (
                <div className="difficulty-selector">
                  <button
                    className="rate-btn"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowDifficultyMenu(!showDifficultyMenu);
                    }}
                    type="button"
                  >
                    Avaliar Dificuldade {showDifficultyMenu ? '▼' : '▶'}
                  </button>
                  {showDifficultyMenu && (
                    <div 
                      className="difficulty-menu"
                      style={{ 
                        display: 'flex',
                        visibility: 'visible',
                        opacity: 1
                      }}
                    >
                      <button
                        className="difficulty-option easy"
                        onClick={() => handleSetDifficulty('easy')}
                        type="button"
                      >
                        😊 Fácil
                      </button>
                      <button
                        className="difficulty-option medium"
                        onClick={() => handleSetDifficulty('medium')}
                        type="button"
                      >
                        😐 Médio
                      </button>
                      <button
                        className="difficulty-option hard"
                        onClick={() => handleSetDifficulty('hard')}
                        type="button"
                      >
                        😰 Difícil
                      </button>
                    </div>
                  )}
                </div>
              )}
              
              <button className="next-btn" onClick={handleNext}>
                Próxima Questão →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default QuestionSolver;

