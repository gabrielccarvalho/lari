import { useState } from 'react';
import './QuestionList.css';

function QuestionList({ questions, onDelete, onSetDifficulty, onSolve, onEdit }) {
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

          {question.options && question.options.length > 0 ? (
            <>
              <button
                className="solve-question-btn"
                onClick={() => onSolve(question)}
              >
                📝 Resolver Questão
              </button>
              <div className="question-options">
                {question.options.map((option, idx) => (
                  <div key={idx} className="option">
                    <span className="option-letter">{String.fromCharCode(65 + idx)})</span>
                    <span>{option}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="no-options-container" style={{ 
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              marginTop: '1rem'
            }}>
              <div className="no-options-message" style={{ 
                padding: '1rem', 
                background: '#fef3c7', 
                borderRadius: '8px', 
                color: '#92400e',
                fontSize: '0.9rem',
                flex: 1
              }}>
                ⚠️ Esta questão não possui alternativas. Adicione alternativas na edição para poder resolvê-la.
              </div>
              <button
                className="edit-question-btn"
                onClick={() => onEdit && onEdit(question)}
                style={{
                  background: '#f59e0b',
                  color: 'white',
                  border: 'none',
                  padding: '0.5rem 1rem',
                  borderRadius: '6px',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
                onMouseOver={(e) => e.target.style.background = '#d97706'}
                onMouseOut={(e) => e.target.style.background = '#f59e0b'}
              >
                ✏️ Editar Questão
              </button>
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

