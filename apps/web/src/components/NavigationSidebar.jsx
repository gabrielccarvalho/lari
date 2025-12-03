import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { BookOpen, ChevronLeft, ChevronRight, Settings, SquareStack } from 'lucide-react';
import { useState } from 'react';

function NavigationSidebar({ currentView, onNavigate }) {
  const [isOpen, setIsOpen] = useState(true);

  const menuItems = [
    {
      id: 'questions',
      label: 'Questões',
      icon: BookOpen,
      view: 'list',
      description: 'Banco de questões'
    },
    {
      id: 'flashcards',
      label: 'Flashcards',
      icon: SquareStack,
      view: 'flashcard-manager',
      description: 'Estudar com flashcards'
    },
    {
      id: 'study-manager',
      label: 'Gerenciar Estudos',
      icon: Settings,
      view: 'study-manager',
      description: 'Gerenciar estatísticas'
    }
  ];

  return (
    <div className={cn(
      "fixed left-0 top-0 h-screen bg-gradient-to-b from-slate-900 to-slate-800 text-white transition-all duration-300 z-[1000] shadow-xl flex flex-col",
      isOpen ? "w-[280px]" : "w-[70px]"
    )}>
      <Button
        variant="default"
        size="icon"
        className={cn(
          "absolute top-4 -right-[15px] w-[30px] h-[30px] rounded-full bg-indigo-500 hover:bg-purple-600 text-white shadow-lg z-[1001] transition-transform hover:scale-110"
        )}
        onClick={() => setIsOpen(!isOpen)}
        title={isOpen ? 'Recolher' : 'Expandir'}
      >
        {isOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </Button>

      <div className="p-8 h-full overflow-y-auto flex flex-col justify-between">
        <nav className="flex flex-col gap-3 flex-1 justify-between min-h-0">
          <div className="flex flex-col gap-3">
            {menuItems.slice(0, 2).map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.view;
              return (
                <Button
                  key={item.id}
                  variant="ghost"
                  className={cn(
                    "flex items-center gap-4 p-4 h-auto justify-start text-white hover:bg-white/10 hover:text-white transition-all",
                    isActive && "bg-gradient-to-r from-indigo-500 to-purple-600 border-white/30 shadow-lg",
                    !isOpen && "justify-center p-4"
                  )}
                  onClick={() => onNavigate(item.view)}
                  title={item.description}
                >
                  <Icon className={cn("h-7 w-7 flex-shrink-0")} />
                  {isOpen && (
                    <div className="flex flex-col gap-1 text-left flex-1 min-w-0">
                      <span className="text-lg font-semibold leading-tight">{item.label}</span>
                      <span className="text-sm opacity-80 leading-tight">{item.description}</span>
                    </div>
                  )}
                </Button>
              );
            })}
          </div>
          <div className={cn(
            "flex flex-col gap-3 pt-6 border-t border-white/10",
            !isOpen && "pt-4"
          )}>
            {menuItems.slice(2).map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.view;
              return (
                <Button
                  key={item.id}
                  variant="ghost"
                  className={cn(
                    "flex items-center gap-4 p-4 h-auto justify-start text-white hover:bg-white/10 hover:text-white transition-all",
                    isActive && "bg-gradient-to-r from-indigo-500 to-purple-600 border-white/30 shadow-lg",
                    !isOpen && "justify-center p-4"
                  )}
                  onClick={() => onNavigate(item.view)}
                  title={item.description}
                >
                  <Icon className={cn("h-7 w-7 flex-shrink-0")} />
                  {isOpen && (
                    <span className="text-lg font-semibold">{item.label}</span>
                  )}
                </Button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

export default NavigationSidebar;

