import { useState } from 'react';
import { toast } from 'sonner';
import './StatsSidebar.css';

function StatsSidebar({ questions, onStartExam, onFilterBySubject, onStartFlashcards }) {
  const [isOpen, setIsOpen] = useState(true);

  // Questões nunca acertadas
  const neverCorrectQuestions = questions.filter(q => 
    q.attempts && q.attempts > 0 && (q.correct || 0) === 0 && q.options && q.options.length > 0
  );

  // Calcular especialidades com menor índice de acerto
  const getLowestAccuracySubjects = () => {
    const subjectStats = {};
    
    questions.forEach(q => {
      if (q.attempts && q.attempts > 0) {
        if (!subjectStats[q.subject]) {
          subjectStats[q.subject] = { attempts: 0, correct: 0 };
        }
        subjectStats[q.subject].attempts += q.attempts;
        subjectStats[q.subject].correct += q.correct || 0;
      }
    });

    return Object.entries(subjectStats)
      .map(([subject, data]) => ({
        subject,
        accuracy: ((data.correct / data.attempts) * 100).toFixed(0),
        attempts: data.attempts
      }))
      .filter(s => s.attempts >= 3) // Pelo menos 3 tentativas
      .sort((a, b) => parseFloat(a.accuracy) - parseFloat(b.accuracy))
      .slice(0, 5); // Top 5 piores
  };

  const lowestAccuracySubjects = getLowestAccuracySubjects();

  // Questões feitas por dia (últimos 30 dias)
  const getDailyQuestions = () => {
    const dailyData = {};
    const today = new Date();
    
    // Inicializar últimos 30 dias
    for (let i = 29; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      dailyData[dateStr] = 0;
    }

    // Contar questões por data (usando lastStudyDate ou estimar)
    questions.forEach(q => {
      if (q.attempts && q.attempts > 0) {
        // Usar data de última tentativa se disponível, senão estimar
        const lastAttempt = q.lastAttemptDate || new Date().toISOString().split('T')[0];
        if (dailyData[lastAttempt] !== undefined) {
          dailyData[lastAttempt] += q.attempts;
        }
      }
    });

    return Object.entries(dailyData).map(([date, count]) => ({
      date,
      count,
      day: new Date(date).getDate(),
      month: new Date(date).toLocaleDateString('pt-BR', { month: 'short' })
    }));
  };

  const dailyQuestions = getDailyQuestions();
  const maxDailyCount = Math.max(...dailyQuestions.map(d => d.count), 1);

  // Relatório de revisão
  const getReviewReport = () => {
    const today = new Date();
    const last30Days = questions.filter(q => {
      if (!q.attempts || q.attempts === 0) return false;
      const lastAttempt = q.lastAttemptDate || new Date().toISOString().split('T')[0];
      const lastDate = new Date(lastAttempt);
      const daysDiff = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));
      return daysDiff <= 30;
    });

    const subjectsReviewed = [...new Set(last30Days.map(q => q.subject))];

    return {
      questionsDone: last30Days.length,
      subjectsCount: subjectsReviewed.length,
      date: today.toLocaleDateString('pt-BR')
    };
  };

  const reviewReport = getReviewReport();

  const handleStartNeverCorrectTest = () => {
    if (neverCorrectQuestions.length === 0) {
      toast.warning('Não há questões nunca acertadas para fazer teste!');
      return;
    }
    onStartExam(neverCorrectQuestions);
  };

  const handleReviewSubject = (subject) => {
    const subjectQuestions = questions.filter(q => 
      q.subject === subject && q.options && q.options.length > 0
    );
    if (subjectQuestions.length === 0) {
      toast.warning(`Não há questões de ${subject} disponíveis!`);
      return;
    }
    onStartExam(subjectQuestions);
  };

  return (
    <>
      <button 
        className={`stats-sidebar-toggle ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? '◀' : '▶'}
      </button>

      <div className={`stats-sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-content">
          {/* Questões Nunca Acertadas */}
          <div className="stats-panel never-correct">
            <h3 className="panel-title">QUESTÕES NUNCA ACERTADAS</h3>
            <div className="panel-content">
              <div className="count-display">
                <span className="count-number">{neverCorrectQuestions.length}</span>
              </div>
              <div className="action-buttons-group">
                <button 
                  className="action-btn test-btn"
                  onClick={handleStartNeverCorrectTest}
                  disabled={neverCorrectQuestions.length === 0}
                >
                  Fazer Teste
                </button>
                <button 
                  className="action-btn flashcard-btn"
                  onClick={() => onStartFlashcards && onStartFlashcards(neverCorrectQuestions)}
                  disabled={neverCorrectQuestions.length === 0}
                >
                  🎴 Flashcards
                </button>
              </div>
            </div>
          </div>

          {/* Revisar com Urgência */}
          <div className="stats-panel urgent-review">
            <h3 className="panel-title">REVISAR COM URGÊNCIA</h3>
            <p className="panel-subtitle">Menores índices de acerto</p>
            <div className="review-list">
              {lowestAccuracySubjects.length === 0 ? (
                <p className="no-data">Nenhum dado suficiente para análise</p>
              ) : (
                lowestAccuracySubjects.map((item, idx) => (
                  <div key={idx} className="review-item">
                    <div className="review-info">
                      <span className="subject-name">{item.subject}</span>
                      <span className={`accuracy ${parseFloat(item.accuracy) < 50 ? 'low' : 'medium'}`}>
                        {item.accuracy}%
                      </span>
                    </div>
                    <button 
                      className="review-btn"
                      onClick={() => handleReviewSubject(item.subject)}
                    >
                      Revisar
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Relatório de Revisão */}
          <div className="stats-panel review-report">
            <h3 className="panel-title">RELATÓRIO DE REVISÃO</h3>
            <div className="report-content">
              <div className="report-item">
                <span className="report-label">{reviewReport.questionsDone} Questões feitas</span>
              </div>
              <div className="report-item">
                <span className="report-label">{reviewReport.subjectsCount} Especialidades</span>
              </div>
              <div className="report-item date-item">
                <span className="report-label">{reviewReport.date}</span>
                <span className="refresh-icon">↻</span>
              </div>
            </div>
          </div>

          {/* Questões Feitas por Dia */}
          <div className="stats-panel daily-questions">
            <h3 className="panel-title">QUESTÕES FEITAS POR DIA</h3>
            <div className="daily-chart">
              {dailyQuestions.map((day, idx) => (
                <div key={idx} className="daily-bar-container">
                  <div 
                    className="daily-bar"
                    style={{ 
                      height: `${(day.count / maxDailyCount) * 100}%`,
                      minHeight: day.count > 0 ? '4px' : '0'
                    }}
                    title={`${day.count} questões em ${day.day}/${day.month}`}
                  />
                  {idx % 5 === 0 && (
                    <span className="daily-label">{day.day}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default StatsSidebar;

