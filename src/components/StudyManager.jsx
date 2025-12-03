import { useState, useEffect } from 'react';
import './StudyManager.css';

function StudyManager({ onBack, onNavigate }) {
  const [totalStudyTime, setTotalStudyTime] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastStudyDate, setLastStudyDate] = useState(null);

  useEffect(() => {
    loadStudyData();
  }, []);

  const loadStudyData = () => {
    const savedTime = localStorage.getItem('totalStudyTime');
    const currentStreak = localStorage.getItem('studyStreak');
    const lastDate = localStorage.getItem('lastStudyDate');

    setTotalStudyTime(savedTime ? parseInt(savedTime) : 0);
    setStreak(currentStreak ? parseInt(currentStreak) : 0);
    setLastStudyDate(lastDate);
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

  const handleResetTime = () => {
    if (window.confirm('Tem certeza que deseja zerar o tempo de estudo?')) {
      localStorage.removeItem('totalStudyTime');
      setTotalStudyTime(0);
    }
  };

  const handleResetStreak = () => {
    if (window.confirm('Tem certeza que deseja zerar o streak de dias consecutivos?')) {
      localStorage.removeItem('studyStreak');
      localStorage.removeItem('lastStudyDate');
      setStreak(0);
      setLastStudyDate(null);
    }
  };

  const handleResetAll = () => {
    if (window.confirm('Tem certeza que deseja resetar todas as estatísticas de estudo?')) {
      localStorage.removeItem('totalStudyTime');
      localStorage.removeItem('studyStreak');
      localStorage.removeItem('lastStudyDate');
      setTotalStudyTime(0);
      setStreak(0);
      setLastStudyDate(null);
    }
  };

  return (
    <div className="study-manager">
      <div className="manager-header">
        <button className="back-btn" onClick={onBack}>
          ← Voltar
        </button>
        <h1>⚙️ Gerenciar Estudos</h1>
      </div>

      <div className="manager-content">
        <div className="stats-cards">
          {/* Card de Tempo de Estudo */}
          <div className="stat-card time-card">
            <div className="card-icon">⏰</div>
            <h3>Tempo Total de Estudo</h3>
            <div className="stat-value-large">
              {formatTime(totalStudyTime)}
            </div>
            <div className="stat-details">
              <p>Horas: {Math.floor(totalStudyTime / 3600)}</p>
              <p>Minutos: {Math.floor((totalStudyTime % 3600) / 60)}</p>
              <p>Segundos: {totalStudyTime % 60}</p>
            </div>
            <button className="reset-btn" onClick={handleResetTime}>
              Zerar Tempo
            </button>
          </div>

          {/* Card de Streak */}
          <div className="stat-card streak-card">
            <div className="card-icon">🔥</div>
            <h3>Dias Consecutivos</h3>
            <div className="stat-value-large">
              {streak} {streak === 1 ? 'dia' : 'dias'}
            </div>
            <div className="stat-details">
              {lastStudyDate ? (
                <p>Último estudo: {new Date(lastStudyDate).toLocaleDateString('pt-BR')}</p>
              ) : (
                <p>Nenhum estudo registrado ainda</p>
              )}
            </div>
            <button className="reset-btn" onClick={handleResetStreak}>
              Zerar Streak
            </button>
          </div>
        </div>

        {/* Cards de Gerenciamento */}
        <div className="management-cards">
          {/* Card de Gerenciar Questões */}
          <div className="management-card questions-card">
            <div className="card-icon-large">📚</div>
            <h3>Gerenciar Questões</h3>
            <p>Visualize, edite e organize todas as suas questões</p>
            <button 
              className="management-btn"
              onClick={() => onNavigate && onNavigate('question-manager')}
            >
              Ir para Questões
            </button>
          </div>

          {/* Card de Gerenciar Flashcards */}
          <div className="management-card flashcards-card">
            <div className="card-icon-large">🎴</div>
            <h3>Gerenciar Flashcards</h3>
            <p>Crie e organize seus flashcards para estudo</p>
            <button 
              className="management-btn"
              onClick={() => onNavigate && onNavigate('flashcard-manager')}
            >
              Ir para Flashcards
            </button>
          </div>
        </div>

        {/* Ações Rápidas */}
        <div className="quick-actions">
          <h2>Ações Rápidas</h2>
          <button className="action-btn danger" onClick={handleResetAll}>
            🔄 Resetar Todas as Estatísticas
          </button>
        </div>

        {/* Informações */}
        <div className="info-section">
          <h2>ℹ️ Informações</h2>
          <div className="info-content">
            <p>
              <strong>Tempo de Estudo:</strong> É contabilizado automaticamente quando você resolve questões ou faz provas.
            </p>
            <p>
              <strong>Streak:</strong> Conta os dias consecutivos em que você estudou. O streak é atualizado uma vez por dia.
            </p>
            <p>
              <strong>Atenção:</strong> Ao resetar as estatísticas, os dados não poderão ser recuperados.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default StudyManager;

