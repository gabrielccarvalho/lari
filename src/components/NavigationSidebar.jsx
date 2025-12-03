import { useState } from 'react';
import './NavigationSidebar.css';

function NavigationSidebar({ currentView, onNavigate }) {
  const [isOpen, setIsOpen] = useState(true);

  const menuItems = [
    {
      id: 'questions',
      label: 'Questões',
      icon: '📚',
      view: 'list',
      description: 'Banco de questões'
    },
    {
      id: 'flashcards',
      label: 'Flashcards',
      icon: '🎴',
      view: 'flashcard-manager',
      description: 'Estudar com flashcards'
    },
    {
      id: 'study-manager',
      label: 'Gerenciar Estudos',
      icon: '⚙️',
      view: 'study-manager',
      description: 'Gerenciar estatísticas'
    }
  ];

  return (
    <div className={`navigation-sidebar ${isOpen ? 'open' : 'closed'}`}>
      <button 
        className="sidebar-toggle"
        onClick={() => setIsOpen(!isOpen)}
        title={isOpen ? 'Recolher' : 'Expandir'}
      >
        {isOpen ? '◀' : '▶'}
      </button>

      <div className="sidebar-content">
        <nav className="sidebar-nav">
          <div>
            {menuItems.slice(0, 2).map((item) => (
              <button
                key={item.id}
                className={`nav-item ${currentView === item.view ? 'active' : ''}`}
                onClick={() => onNavigate(item.view)}
                title={item.description}
              >
                <span className="nav-icon">{item.icon}</span>
                {isOpen && (
                  <div className="nav-text">
                    <span className="nav-label">{item.label}</span>
                    <span className="nav-description">{item.description}</span>
                  </div>
                )}
              </button>
            ))}
          </div>
          <div className="sidebar-nav-bottom">
            {menuItems.slice(2).map((item) => (
              <button
                key={item.id}
                className={`nav-item ${currentView === item.view ? 'active' : ''}`}
                onClick={() => onNavigate(item.view)}
                title={item.description}
              >
                <span className="nav-icon">{item.icon}</span>
                {isOpen && (
                  <div className="nav-text">
                    <span className="nav-label">{item.label}</span>
                  </div>
                )}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}

export default NavigationSidebar;

