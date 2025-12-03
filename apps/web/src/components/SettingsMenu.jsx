import { useState } from 'react';
import './SettingsMenu.css';

function SettingsMenu({ onClearAll, questionCount }) {
  const [isOpen, setIsOpen] = useState(false);

  if (questionCount === 0) return null;

  return (
    <div className="settings-menu">
      <button 
        className="settings-toggle"
        onClick={() => setIsOpen(!isOpen)}
        title="Configurações"
      >
        ⚙️
      </button>
      
      {isOpen && (
        <>
          <div className="menu-overlay" onClick={() => setIsOpen(false)} />
          <div className="settings-dropdown">
            <button
              className="settings-item danger"
              onClick={() => {
                if (window.confirm('Tem certeza que deseja limpar todas as questões? Esta ação não pode ser desfeita.')) {
                  onClearAll();
                  setIsOpen(false);
                }
              }}
            >
              🗑️ Limpar Todas as Questões
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default SettingsMenu;

