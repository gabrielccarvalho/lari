import SettingsMenu from './SettingsMenu';
import { cn } from '@/lib/utils';

function Header({ onClearAll, questionCount }) {
  return (
    <header className={cn(
      "bg-gradient-to-br from-indigo-500 to-purple-600 text-white p-8 shadow-lg"
    )}>
      <div className="max-w-7xl mx-auto flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-bold mb-2">📚 Banco de Questões</h1>
          <p className="text-lg opacity-90">Organize e gerencie suas questões de prova</p>
        </div>
        <SettingsMenu onClearAll={onClearAll} questionCount={questionCount} />
      </div>
    </header>
  );
}

export default Header;

