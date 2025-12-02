import { useState } from 'react';
import './QuestionList.css';

function QuestionList({ questions, onDelete, onSetDifficulty, onSolve }) {
  const [showDifficultyMenu, setShowDifficultyMenu] = useState(null);
  const [showAnswers, setShowAnswers] = useState({});
  
  const handleDifficultySelect = (questionId, difficulty) => {
    onSetDifficulty(questionId, difficulty);
    setShowDifficultyMenu(null);
  };

  const toggleAnswer = (questionId) => {
    setShowAnswers(prev => ({
      ...prev,
      [questionId]: !prev[questionId]
    }));
  };

  if (questions.length === 0) {
    return (
      <div className="empty-state">
        <p>Nenhuma questão encontrada.</p>
        <p>Importe um PDF ou adicione questões manualmente.</p>
      </div>
    );
  }

  return (
    <div className="question-list">
      {questions.map((question) => (
        <div key={question.id} className="question-card">
          <div className="question-header">
            <div className="question-meta">
              <span className="badge subject">{question.subject}</span>
              <span className="badge year">{question.year}</span>
              {question.source && (
                <span className="badge source">{question.source}</span>
              )}
              {question.difficulty && (
                <span className={`badge difficulty difficulty-${question.difficulty.toLowerCase()}`}>
                  {question.difficulty}
                </span>
              )}
            </div>
            <div className="question-actions">
              {!question.difficulty && (
                <div className="difficulty-selector">
                  <button
                    className="solve-btn"
                    onClick={() => setShowDifficultyMenu(showDifficultyMenu === question.id ? null : question.id)}
                    title="Marcar como resolvida"
                  >
                    ✓ Resolvi
                  </button>
                  {showDifficultyMenu === question.id && (
                    <div className="difficulty-menu">
                      <button
                        className="difficulty-option easy"
                        onClick={() => handleDifficultySelect(question.id, 'Fácil')}
                      >
                        Fácil
                      </button>
                      <button
                        className="difficulty-option medium"
                        onClick={() => handleDifficultySelect(question.id, 'Médio')}
                      >
                        Médio
                      </button>
                      <button
                        className="difficulty-option hard"
                        onClick={() => handleDifficultySelect(question.id, 'Difícil')}
                      >
                        Difícil
                      </button>
                    </div>
                  )}
                </div>
              )}
              <button
                className="delete-btn"
                onClick={() => onDelete(question.id)}
                title="Excluir questão"
              >
                ✕
              </button>
            </div>
          </div>
          <div className="question-content">
            <p>{question.text}</p>
          </div>

          {question.options && question.options.length > 0 && (
            <button
              className="solve-question-btn"
              onClick={() => onSolve(question)}
            >
              📝 Resolver Questão
            </button>
          )}
          {question.options && question.options.length > 0 && (
            <div className="question-options">
              {question.options.map((option, idx) => (
                <div key={idx} className="option">
                  <span className="option-letter">{String.fromCharCode(65 + idx)})</span>
                  <span>{option}</span>
                </div>
              ))}
            </div>
          )}
          {question.answer && (
            <div className="question-answer-section">
              <button
                className="show-answer-btn"
                onClick={() => toggleAnswer(question.id)}
              >
                {showAnswers[question.id] ? '👁️ Ocultar Resposta' : '👁️‍🗨️ Mostrar Resposta'}
              </button>
              {showAnswers[question.id] && (
                <div className="question-answer">
                  <strong>Resposta:</strong> {question.answer}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default QuestionList;

