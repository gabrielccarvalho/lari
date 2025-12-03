import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import './Dashboard.css';

function Dashboard({ questions }) {
  // Calcular estatísticas gerais
  const getGeneralStats = () => {
    const questionsWithStats = questions.filter(q => q.attempts && q.attempts > 0);
    
    if (questionsWithStats.length === 0) {
      return { total: 0, correct: 0, incorrect: 0, percentage: 0 };
    }

    const totalAttempts = questionsWithStats.reduce((sum, q) => sum + q.attempts, 0);
    const totalCorrect = questionsWithStats.reduce((sum, q) => sum + q.correct, 0);
    const totalIncorrect = totalAttempts - totalCorrect;
    const percentage = ((totalCorrect / totalAttempts) * 100).toFixed(1);

    return {
      total: totalAttempts,
      correct: totalCorrect,
      incorrect: totalIncorrect,
      percentage: parseFloat(percentage)
    };
  };

  // Calcular estatísticas por assunto
  const getStatsBySubject = () => {
    const subjects = {};

    questions.forEach(q => {
      if (q.attempts && q.attempts > 0) {
        if (!subjects[q.subject]) {
          subjects[q.subject] = { attempts: 0, correct: 0 };
        }
        subjects[q.subject].attempts += q.attempts;
        subjects[q.subject].correct += q.correct || 0;
      }
    });

    return Object.entries(subjects).map(([subject, data]) => ({
      subject,
      attempts: data.attempts,
      correct: data.correct,
      percentage: ((data.correct / data.attempts) * 100).toFixed(1)
    })).sort((a, b) => b.percentage - a.percentage);
  };

  // Calcular total de horas estudadas
  const getTotalStudyTime = () => {
    // Buscar tempo total do localStorage
    const savedTime = localStorage.getItem('totalStudyTime');
    const totalSeconds = savedTime ? parseInt(savedTime) : 0;
    
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    
    return {
      totalSeconds,
      hours,
      minutes,
      seconds,
      formatted: hours > 0 
        ? `${hours}h ${minutes}m`
        : minutes > 0
        ? `${minutes}m ${seconds}s`
        : `${seconds}s`
    };
  };

  // Calcular dias consecutivos (streak)
  const getStudyStreak = () => {
    const lastStudyDate = localStorage.getItem('lastStudyDate');
    const currentStreak = localStorage.getItem('studyStreak');
    
    if (!lastStudyDate) {
      return { days: 0, isActive: false };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const lastDate = new Date(lastStudyDate);
    lastDate.setHours(0, 0, 0, 0);
    
    const daysDiff = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));
    let streak = currentStreak ? parseInt(currentStreak) : 0;

    // Se estudou hoje ou ontem, mantém o streak
    if (daysDiff === 0) {
      // Estudou hoje - streak ativo
      return { days: streak, isActive: true };
    } else if (daysDiff === 1) {
      // Estudou ontem - streak ainda ativo (mas precisa estudar hoje para continuar)
      return { days: streak, isActive: true };
    } else {
      // Passou mais de 1 dia - streak quebrado
      return { days: 0, isActive: false };
    }
  };

  const studyTime = getTotalStudyTime();
  const streak = getStudyStreak();

  const generalStats = getGeneralStats();
  const subjectStats = getStatsBySubject();

  // Calcular ângulo para o gráfico circular
  const correctAngle = (generalStats.correct / generalStats.total) * 360 || 0;

  if (generalStats.total === 0) {
    return (
      <div className="dashboard">
        <h2>📊 Suas Estatísticas</h2>
        <div className="no-stats">
          <p>Ainda não há estatísticas disponíveis.</p>
          <p>Comece resolvendo questões para ver seu desempenho!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <h2>📊 Suas Estatísticas</h2>

      {/* Seção de Tempo de Estudo */}
      <div className="study-time-section">
        <div className="study-time-card">
          {/* Lado Esquerdo - Horas Totais */}
          <div className="study-time-left">
            <div className="study-time-icon">⏰</div>
            <div className="study-time-content">
              <h3>Total de Horas Estudadas</h3>
              <div className="study-time-display">
                <div className="study-time-main">
                  <span className="study-time-value">{studyTime.hours}</span>
                  <span className="study-time-unit">horas</span>
                </div>
                <div className="study-time-details">
                  <span>{studyTime.minutes} minutos</span>
                  {studyTime.hours === 0 && <span>{studyTime.seconds} segundos</span>}
                </div>
              </div>
              <div className="study-time-total">
                Total: {studyTime.formatted}
              </div>
            </div>
          </div>

          {/* Divisor */}
          <div className="card-divider"></div>

          {/* Lado Direito - Streak */}
          <div className="study-time-right">
            <div className="streak-icon">🔥</div>
            <div className="streak-content">
              <h3>Dias Consecutivos</h3>
              <div className="streak-display">
                <div className={cn("streak-value", streak.isActive ? 'active' : 'inactive')}>
                  {streak.days}
                </div>
                <div className="streak-unit">
                  {streak.days === 1 ? 'dia' : 'dias'}
                </div>
              </div>
              {streak.isActive && streak.days > 0 && (
                <div className="streak-status">Streak ativo! 🔥</div>
              )}
              {!streak.isActive && streak.days === 0 && (
                <div className="streak-status">Comece seu streak hoje!</div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        {/* Gráfico Circular Geral */}
        <Card className="stats-card main-stats">
          <CardHeader>
            <CardTitle className="text-center">Desempenho Geral</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="circular-chart">
              <svg viewBox="0 0 200 200">
                {/* Círculo de fundo */}
                <circle
                  cx="100"
                  cy="100"
                  r="80"
                  fill="none"
                  stroke="#fee2e2"
                  strokeWidth="20"
                />
                {/* Círculo de progresso */}
                <circle
                  cx="100"
                  cy="100"
                  r="80"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="20"
                  strokeDasharray={`${correctAngle * 1.396} ${360 * 1.396}`}
                  strokeDashoffset="0"
                  transform="rotate(-90 100 100)"
                  strokeLinecap="round"
                />
                {/* Texto no centro */}
                <text
                  x="100"
                  y="95"
                  textAnchor="middle"
                  fontSize="32"
                  fontWeight="700"
                  fill="#4f46e5"
                >
                  {generalStats.percentage}%
                </text>
                <text
                  x="100"
                  y="115"
                  textAnchor="middle"
                  fontSize="14"
                  fill="#6b7280"
                >
                  de acerto
                </text>
              </svg>
            </div>

            <div className="stats-summary">
              <div className="stat-item correct">
                <span className="stat-icon">✓</span>
                <div>
                  <div className="stat-value">{generalStats.correct}</div>
                  <div className="stat-label">Acertos</div>
                </div>
              </div>
              <div className="stat-item incorrect">
                <span className="stat-icon">✗</span>
                <div>
                  <div className="stat-value">{generalStats.incorrect}</div>
                  <div className="stat-label">Erros</div>
                </div>
              </div>
              <div className="stat-item total">
                <span className="stat-icon">📝</span>
                <div>
                  <div className="stat-value">{generalStats.total}</div>
                  <div className="stat-label">Total</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Estatísticas por Assunto */}
        <Card className="stats-card subject-stats">
          <CardHeader>
            <CardTitle className="text-center">Desempenho por Assunto</CardTitle>
          </CardHeader>
          <CardContent>
            {subjectStats.length === 0 ? (
              <p className="no-data">Nenhum assunto respondido ainda.</p>
            ) : (
              <div className="subject-list">
                {subjectStats.map((stat, idx) => (
                  <div key={idx} className="subject-item">
                    <div className="subject-header">
                      <span className="subject-name">{stat.subject}</span>
                      <span className="subject-percentage">{stat.percentage}%</span>
                    </div>
                    <div className="progress-bar-container">
                      <div 
                        className="progress-bar-fill"
                        style={{ 
                          width: `${stat.percentage}%`,
                          backgroundColor: stat.percentage >= 70 ? '#10b981' : 
                                         stat.percentage >= 50 ? '#f59e0b' : '#ef4444'
                        }}
                      />
                    </div>
                    <div className="subject-details">
                      <span>{stat.correct} acertos</span>
                      <span>{stat.attempts} tentativas</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Cards de Informações Extras */}
      <div className="info-cards">
        <Card className="info-card">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="info-icon">📚</div>
            <div className="info-content">
              <div className="info-value">{questions.length}</div>
              <div className="info-label">Questões no Banco</div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="info-card">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="info-icon">✓</div>
            <div className="info-content">
              <div className="info-value">
                {questions.filter(q => q.difficulty).length}
              </div>
              <div className="info-label">Questões Resolvidas</div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="info-card">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="info-icon">⏳</div>
            <div className="info-content">
              <div className="info-value">
                {questions.filter(q => !q.difficulty).length}
              </div>
              <div className="info-label">Questões Pendentes</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default Dashboard;
