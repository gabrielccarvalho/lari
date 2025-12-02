import SettingsMenu from './SettingsMenu';
import './Header.css';

function Header({ onClearAll, questionCount }) {
  return (
    <header className="header">
      <div className="header-content">
        <div>
          <h1>📚 Banco de Questões</h1>
          <p>Organize e gerencie suas questões de prova</p>
        </div>
        <SettingsMenu onClearAll={onClearAll} questionCount={questionCount} />
      </div>
    </header>
  );
}

export default Header;

