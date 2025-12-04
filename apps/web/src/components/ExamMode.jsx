import { useEffect, useRef, useState } from 'react';
import './ExamMode.css';

function ExamMode({ questions, onBack, onSetDifficulty, onUpdateStats }) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [eliminatedOptions, setEliminatedOptions] = useState({});
  const [showResults, setShowResults] = useState(false);
  const [showAnswersInResults, setShowAnswersInResults] = useState({});
  const [expandedQuestionIndex, setExpandedQuestionIndex] = useState(null);
  
  // Estados para cronômetro
  const [totalTime, setTotalTime] = useState(0); // em segundos
  const [questionTimes, setQuestionTimes] = useState({}); // tempo gasto em cada questão
  const [currentQuestionStartTime, setCurrentQuestionStartTime] = useState(Date.now());
  const [currentQuestionElapsed, setCurrentQuestionElapsed] = useState(0); // tempo atual da questão
  const intervalRef = useRef(null);
  const questionIntervalRef = useRef(null);

  const currentQuestion = questions[currentQuestionIndex];
  const currentAnswer = answers[currentQuestionIndex];
  const currentEliminated = eliminatedOptions[currentQuestionIndex] || [];

  // Iniciar cronômetro quando a prova começa
  useEffect(() => {
    if (!showResults) {
      intervalRef.current = setInterval(() => {
        setTotalTime(prev => prev + 1);
      }, 1000);

      questionIntervalRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - currentQuestionStartTime) / 1000);
        const savedTime = questionTimes[currentQuestionIndex] || 0;
        setCurrentQuestionElapsed(savedTime + elapsed);
      }, 1000);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (questionIntervalRef.current) {
        clearInterval(questionIntervalRef.current);
      }
    };
  }, [showResults, currentQuestionIndex, currentQuestionStartTime, questionTimes]);

  // Rastrear tempo por questão
  useEffect(() => {
    if (!showResults) {
      const now = Date.now();
      // Salvar tempo gasto na questão anterior
      if (currentQuestionIndex > 0) {
        const previousIndex = currentQuestionIndex - 1;
        const timeSpent = Math.floor((now - currentQuestionStartTime) / 1000);
        setQuestionTimes(prev => ({
          ...prev,
          [previousIndex]: (prev[previousIndex] || 0) + timeSpent
        }));
      }
      // Iniciar contagem para a questão atual
      setCurrentQuestionStartTime(now);
      setCurrentQuestionElapsed(0);
    }
  }, [currentQuestionIndex, showResults]);


  const handleSelectOption = (optionIndex) => {
    if (currentEliminated.includes(optionIndex)) return;
    
    setAnswers({
      ...answers,
      [currentQuestionIndex]: optionIndex,
    });
  };

  const handleEliminateOption = (optionIndex) => {
    const eliminated = currentEliminated.includes(optionIndex)
      ? currentEliminated.filter(i => i !== optionIndex)
      : [...currentEliminated, optionIndex];
    
    setEliminatedOptions({
      ...eliminatedOptions,
      [currentQuestionIndex]: eliminated,
    });
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const handleFinishExam = () => {
    // Salvar tempo da questão atual antes de finalizar
    const timeSpent = Math.floor((Date.now() - currentQuestionStartTime) / 1000);
    const finalQuestionTimes = {
      ...questionTimes,
      [currentQuestionIndex]: (questionTimes[currentQuestionIndex] || 0) + timeSpent
    };
    setQuestionTimes(finalQuestionTimes);
    
    // Usar finalQuestionTimes nos resultados
    const calculateResultsWithTimes = () => {
      let correct = 0;
      const results = questions.map((question, idx) => {
        const userAnswer = answers[idx];
        if (userAnswer === undefined || !question.answer) return null;

        const selectedLetter = String.fromCharCode(65 + userAnswer);
        const selectedText = question.options[userAnswer];
        
        const isCorrect = 
          question.answer === selectedLetter ||
          question.answer === selectedLetter.toLowerCase() ||
          question.answer === selectedText ||
          question.answer === `${selectedLetter})` ||
          question.answer === `${selectedLetter.toLowerCase()})`;

        if (isCorrect) correct++;
        return { 
          question, 
          userAnswer, 
          isCorrect,
          timeSpent: finalQuestionTimes[idx] || 0
        };
      });
      return { correct, total: questions.length, results };
    };

    // Atualiza estatísticas de todas as questões respondidas
    if (onUpdateStats) {
      questions.forEach((question, idx) => {
        const userAnswer = answers[idx];
        if (userAnswer !== undefined) {
          // Usar correctAnswer ao invés de answer
          const correctAnswer = question.correctAnswer || question.answer;
          if (!correctAnswer) {
            console.warn(`Questão ${idx + 1} (ID: ${question.id}) não tem resposta correta definida`);
            return;
          }
          
          const selectedLetter = String.fromCharCode(65 + userAnswer);
          const selectedText = question.options && question.options[userAnswer] ? question.options[userAnswer] : '';
          
          // Normalizar a resposta correta
          const normalizedCorrect = String(correctAnswer).trim().toUpperCase();
          const normalizedSelected = selectedLetter.toUpperCase();
          
          const isCorrect = 
            normalizedCorrect === normalizedSelected ||
            normalizedCorrect === selectedLetter ||
            normalizedCorrect === selectedLetter.toLowerCase() ||
            normalizedCorrect === selectedText ||
            normalizedCorrect === `${selectedLetter})` ||
            normalizedCorrect === `${selectedLetter.toLowerCase()})` ||
            (normalizedCorrect.length === 1 && normalizedCorrect.charCodeAt(0) - 65 === userAnswer);
          
          console.log(`Atualizando estatísticas - Questão ${idx + 1}:`, {
            id: question.id,
            userAnswer: selectedLetter,
            correctAnswer: normalizedCorrect,
            isCorrect
          });
          
          onUpdateStats(question.id, isCorrect);
        }
      });
    }
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    if (questionIntervalRef.current) {
      clearInterval(questionIntervalRef.current);
    }
    
    // Atualizar tempo de estudo e streak via API
    updateStudyStats(totalTime);
    
    setShowResults(true);
  };

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  };

  // Atualizar estatísticas de estudo (tempo e streak) via API
  const updateStudyStats = async (timeSpent) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
      
      // Buscar estatísticas atuais
      const response = await fetch(`${API_BASE_URL}/api/study-stats`);
      let currentStats = null;
      
      if (response.ok) {
        currentStats = await response.json();
      }
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayStr = today.toISOString().split('T')[0];
      
      // Calcular novo tempo total
      const currentTotalTime = currentStats?.totalStudyTime || 0;
      const newTotalTime = currentTotalTime + timeSpent;
      
      // Calcular streak
      let streak = currentStats?.streak || 0;
      const lastStudyDate = currentStats?.lastStudyDate;
      
      // Se já estudou hoje, não atualiza o streak novamente
      if (lastStudyDate === todayStr) {
        // Apenas atualiza o tempo
        await fetch(`${API_BASE_URL}/api/study-stats`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            totalStudyTime: newTotalTime,
            streak: streak,
            lastStudyDate: todayStr
          }),
        });
        return;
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
        }
      }
      
      // Atualizar estatísticas
      await fetch(`${API_BASE_URL}/api/study-stats`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          totalStudyTime: newTotalTime,
          streak: streak,
          lastStudyDate: todayStr
        }),
      });
      
      console.log('✅ Estatísticas de estudo atualizadas:', {
        totalTime: newTotalTime,
        streak,
        lastStudyDate: todayStr
      });
    } catch (error) {
      console.error('❌ Erro ao atualizar estatísticas de estudo:', error);
    }
  };

  const calculateResults = () => {
    let correct = 0;
    const results = questions.map((question, idx) => {
      const userAnswer = answers[idx];
      if (userAnswer === undefined) return null;

      const correctAnswer = question.correctAnswer || question.answer;
      if (!correctAnswer) return null;

      const selectedLetter = String.fromCharCode(65 + userAnswer);
      const selectedText = question.options[userAnswer];
      
      // Normalizar a resposta correta
      const normalizedCorrect = String(correctAnswer).trim().toUpperCase();
      const normalizedSelected = selectedLetter.toUpperCase();
      
      const isCorrect = 
        normalizedCorrect === normalizedSelected ||
        normalizedCorrect === selectedLetter ||
        normalizedCorrect === selectedLetter.toLowerCase() ||
        normalizedCorrect === selectedText ||
        normalizedCorrect === `${selectedLetter})` ||
        normalizedCorrect === `${selectedLetter.toLowerCase()})` ||
        normalizedCorrect === `${normalizedSelected})` ||
        (normalizedCorrect.length === 1 && normalizedCorrect.charCodeAt(0) - 65 === userAnswer);

      if (isCorrect) correct++;
      return { 
        question, 
        userAnswer, 
        isCorrect,
        timeSpent: questionTimes[idx] || 0
      };
    });

    return { correct, total: questions.length, results };
  };

  if (showResults) {
    const { correct, total, results } = calculateResults();
    const percentage = ((correct / total) * 100).toFixed(1);

    return (
      <div className="exam-mode">
        <div className="exam-header">
          <button className="back-btn" onClick={onBack}>
            ← Voltar
          </button>
          <h2>Resultado da Prova</h2>
        </div>

        <div className="exam-results">
          <div className="results-summary">
            <div className="score-circle">
              <div className="score-value">{percentage}%</div>
              <div className="score-label">{correct} de {total}</div>
            </div>
            <h3>
              {percentage >= 70 ? '🎉 Parabéns!' : percentage >= 50 ? '👍 Bom trabalho!' : '💪 Continue praticando!'}
            </h3>
            <div className="time-stats">
              <div className="time-stat-item">
                <span className="time-label">⏱️ Tempo Total:</span>
                <span className="time-value">{formatTime(totalTime)}</span>
              </div>
              <div className="time-stat-item">
                <span className="time-label">📊 Tempo Médio por Questão:</span>
                <span className="time-value">
                  {formatTime(Math.floor(totalTime / total))}
                </span>
              </div>
            </div>
          </div>

          <div className="results-list">
            <h4>Detalhes por Questão</h4>
            {results.map((result, idx) => {
              if (!result) return null;
              const isExpanded = expandedQuestionIndex === idx;
              const correctAnswer = result.question.correctAnswer || result.question.answer;
              
              return (
                <div 
                  key={idx} 
                  className={`result-item ${result.isCorrect ? 'correct' : 'incorrect'} ${isExpanded ? 'expanded' : ''}`}
                  onMouseEnter={() => setExpandedQuestionIndex(idx)}
                  onMouseLeave={() => setExpandedQuestionIndex(null)}
                >
                  <div className="result-number">
                    {result.isCorrect ? '✓' : '✗'} Questão {idx + 1}
                  </div>
                  <div className="result-info">
                    {!isExpanded ? (
                      <>
                        <p className="question-preview">{result.question.text.substring(0, 100)}...</p>
                        <div className="result-answer">
                          <div className="answer-row">
                            <span>Sua resposta: <strong>{String.fromCharCode(65 + result.userAnswer)}</strong></span>
                            <span className="question-time">⏱️ {formatTime(result.timeSpent)}</span>
                          </div>
                          {!result.isCorrect && correctAnswer && (
                            <div className="answer-toggle-section">
                              <button
                                className="toggle-answer-btn"
                                onClick={() => setShowAnswersInResults(prev => ({
                                  ...prev,
                                  [idx]: !prev[idx]
                                }))}
                              >
                                {showAnswersInResults[idx] ? '👁️ Ocultar Resposta Correta' : '👁️‍🗨️ Mostrar Resposta Correta'}
                              </button>
                              {showAnswersInResults[idx] && (
                                <span className="correct-answer">Correta: <strong>{correctAnswer}</strong></span>
                              )}
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="expanded-question-content">
                        <div className="expanded-question-text">
                          <h5>Questão {idx + 1}</h5>
                          <p>{result.question.text}</p>
                        </div>
                        {result.question.options && result.question.options.length > 0 && (
                          <div className="expanded-options">
                            <h6>Alternativas:</h6>
                            <div className="expanded-options-list">
                              {result.question.options.map((option, optIdx) => {
                                const optionLetter = String.fromCharCode(65 + optIdx);
                                const isUserAnswer = optIdx === result.userAnswer;
                                const isCorrectOption = correctAnswer && (
                                  correctAnswer.toUpperCase() === optionLetter ||
                                  correctAnswer.toUpperCase() === optionLetter.toUpperCase()
                                );
                                
                                return (
                                  <div 
                                    key={optIdx} 
                                    className={`expanded-option ${isUserAnswer ? 'user-answer' : ''} ${isCorrectOption ? 'correct-option' : ''}`}
                                  >
                                    <span className="expanded-option-letter">{optionLetter}</span>
                                    <span className="expanded-option-text">{option}</span>
                                    {isUserAnswer && <span className="option-badge user-badge">Sua resposta</span>}
                                    {isCorrectOption && <span className="option-badge correct-badge">Correta</span>}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        <div className="expanded-answer-info">
                          <div className="answer-row">
                            <span>Sua resposta: <strong>{String.fromCharCode(65 + result.userAnswer)}</strong></span>
                            <span className="question-time">⏱️ {formatTime(result.timeSpent)}</span>
                          </div>
                          {correctAnswer && (
                            <div className="correct-answer-display">
                              Resposta correta: <strong>{correctAnswer}</strong>
                            </div>
                          )}
                          {result.question.explanation && (
                            <div className="question-explanation">
                              <strong>Explicação:</strong> {result.question.explanation}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button className="finish-btn" onClick={onBack}>
            Concluir Prova
          </button>
        </div>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;

  return (
    <div className="exam-mode">
      <div className="exam-header">
        <button className="back-btn" onClick={onBack}>
          ← Sair da Prova
        </button>
        <div className="exam-progress">
          <div className="progress-top">
            <span className="progress-text">
              Questão {currentQuestionIndex + 1} de {questions.length}
            </span>
            <div className="timer">
              <span className="timer-icon">⏱️</span>
              <span className="timer-text">{formatTime(totalTime)}</span>
            </div>
          </div>
          <div className="progress-bar">
            <div 
              className="progress-fill" 
              style={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
            />
          </div>
          <div className="progress-bottom">
            <span className="answered-count">
              {answeredCount} respondida{answeredCount !== 1 ? 's' : ''}
            </span>
            <span className="current-question-time">
              Tempo nesta questão: {formatTime(currentQuestionElapsed)}
            </span>
          </div>
        </div>
      </div>

      <div className="exam-content">
        <div className="question-info-bar">
          <span className="badge subject">{currentQuestion.subject}</span>
          <span className="badge year">{currentQuestion.year}</span>
          {currentQuestion.source && (
            <span className="badge source">{currentQuestion.source}</span>
          )}
        </div>

        <div className="question-text">
          <h3>Questão {currentQuestionIndex + 1}</h3>
          <p>{currentQuestion.text}</p>
        </div>

        {currentQuestion.options && currentQuestion.options.length > 0 ? (
          <div className="options-container">
            {currentQuestion.options.map((option, idx) => (
              <div key={idx} className="option-wrapper">
                <button
                  className={`option-btn ${currentAnswer === idx ? 'selected' : ''} ${
                    currentEliminated.includes(idx) ? 'eliminated' : ''
                  }`}
                  onClick={() => handleSelectOption(idx)}
                >
                  <span className="option-letter">{String.fromCharCode(65 + idx)}</span>
                  <span className="option-text">{option}</span>
                </button>
                <button
                  className={`eliminate-btn ${currentEliminated.includes(idx) ? 'active' : ''}`}
                  onClick={() => handleEliminateOption(idx)}
                  title={currentEliminated.includes(idx) ? 'Desfazer eliminação' : 'Eliminar alternativa'}
                >
                  ✂️
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="no-options">
            <p>Esta questão não possui alternativas cadastradas.</p>
          </div>
        )}

        <div className="exam-navigation">
          <button
            className="nav-btn"
            onClick={handlePrevious}
            disabled={currentQuestionIndex === 0}
          >
            ← Anterior
          </button>

          <div className="nav-right-buttons">
            {currentQuestionIndex === questions.length - 1 ? (
              <button className="finish-exam-btn" onClick={handleFinishExam}>
                Finalizar Prova
              </button>
            ) : (
              <>
                <button className="nav-btn" onClick={handleNext}>
                  Próxima →
                </button>
                <button className="nav-btn skip-btn" onClick={handleNext}>
                  Próxima Questão
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="question-grid">
        {questions.map((_, idx) => (
          <button
            key={idx}
            className={`question-mini ${idx === currentQuestionIndex ? 'current' : ''} ${
              answers[idx] !== undefined ? 'answered' : ''
            }`}
            onClick={() => setCurrentQuestionIndex(idx)}
          >
            {idx + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

export default ExamMode;

