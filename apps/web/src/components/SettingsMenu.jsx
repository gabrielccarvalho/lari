import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

function SettingsMenu({ onClearAll, questionCount }) {
  if (questionCount === 0) return null;

  const handleClearAll = () => {
    if (window.confirm('Tem certeza que deseja limpar todas as questões? Esta ação não pode ser desfeita.')) {
      onClearAll();
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "text-white hover:bg-white/10 hover:text-white opacity-60 hover:opacity-100"
          )}
          title="Configurações"
        >
          <Settings className="h-5 w-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[220px]">
        <DropdownMenuItem
          onClick={handleClearAll}
          className="text-destructive focus:text-destructive focus:bg-destructive/10"
        >
          🗑️ Limpar Todas as Questões
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default SettingsMenu;

