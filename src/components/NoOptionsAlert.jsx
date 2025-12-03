import './NoOptionsAlert.css';

function NoOptionsAlert({ count, onEdit, onClose }) {
  if (count === 0) return null;

  return (
    <div className="no-options-alert-overlay" onClick={onClose}>
      <div className="no-options-alert" onClick={(e) => e.stopPropagation()}>
        <div className="no-options-alert-header">
          <h3>⚠️ Questões sem Alternativas</h3>
          <button className="close-alert-btn" onClick={onClose}>✕</button>
        </div>
        <div className="no-options-alert-content">
          <p>
            Você tem <strong>{count}</strong> questão{count !== 1 ? 'ões' : ''} sem alternativas cadastradas.
          </p>
          <p className="alert-hint">
            Adicione alternativas para poder resolver essas questões.
          </p>
        </div>
        <div className="no-options-alert-actions">
          <button className="btn-edit-questions" onClick={onEdit}>
            ✏️ Editar Questões
          </button>
          <button className="btn-close-alert" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

export default NoOptionsAlert;

