import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { Check, Eye, EyeOff, FileEdit, Pencil, X } from 'lucide-react';
import { useState } from 'react';

function QuestionList({ questions, onDelete, onSetDifficulty, onSolve, onEdit }) {
  const [showDifficultyMenu, setShowDifficultyMenu] = useState(null);
  const [showAnswers, setShowAnswers] = useState({});
  
  const handleDifficultySelect = (questionId, difficulty) => {
    onSetDifficulty(questionId, difficulty);
    setShowDifficultyMenu(null);
  };

  const toggleAnswer = (questionId) => {
    setShowAnswers(prev => ({
      ...prev,
      [questionId]: !prev[questionId]
    }));
  };

  const getDifficultyColor = (difficulty) => {
    const lower = difficulty.toLowerCase();
    if (lower === 'fácil' || lower === 'easy') return 'bg-green-100 text-green-800 border-green-200';
    if (lower === 'médio' || lower === 'medium') return 'bg-amber-100 text-amber-800 border-amber-200';
    if (lower === 'difícil' || lower === 'hard') return 'bg-red-100 text-red-800 border-red-200';
    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  if (questions.length === 0) {
    return (
      <Card className="p-12 text-center">
        <CardContent className="space-y-2">
          <p className="text-lg text-muted-foreground">Nenhuma questão encontrada.</p>
          <p className="text-muted-foreground">Importe um PDF ou adicione questões manualmente.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {questions.map((question) => (
        <Card key={question.id} className="hover:shadow-md transition-shadow">
          <CardHeader>
            <div className="flex justify-between items-start gap-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                  {question.subject}
                </Badge>
                <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                  {question.year}
                </Badge>
                {question.source && (
                  <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">
                    {question.source}
                  </Badge>
                )}
                {question.difficulty && (
                  <Badge variant="outline" className={cn("font-bold", getDifficultyColor(question.difficulty))}>
                    {question.difficulty}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!question.difficulty && (
                  <DropdownMenu open={showDifficultyMenu === question.id} onOpenChange={(open) => setShowDifficultyMenu(open ? question.id : null)}>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" className="bg-green-600 hover:bg-green-700">
                        <Check className="h-4 w-4 mr-1" />
                        Resolvi
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleDifficultySelect(question.id, 'Fácil')} className="text-green-700">
                        Fácil
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleDifficultySelect(question.id, 'Médio')} className="text-amber-700">
                        Médio
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleDifficultySelect(question.id, 'Difícil')} className="text-red-700">
                        Difícil
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => onDelete(question.id)}
                  title="Excluir questão"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-base leading-relaxed text-foreground">{question.text}</p>

            {question.options && question.options.length > 0 ? (
              <>
                <Button
                  className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700"
                  onClick={() => onSolve(question)}
                >
                  <FileEdit className="h-4 w-4 mr-2" />
                  Resolver Questão
                </Button>
                <div className="bg-muted p-4 rounded-lg space-y-3">
                  {question.options.map((option, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="font-semibold text-indigo-600 min-w-[25px]">
                        {String.fromCharCode(65 + idx)})
                      </span>
                      <span className="flex-1">{option}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-4 mt-4">
                <Alert className="flex-1 bg-amber-50 border-amber-200">
                  <AlertDescription className="text-amber-800">
                    ⚠️ Esta questão não possui alternativas. Adicione alternativas na edição para poder resolvê-la.
                  </AlertDescription>
                </Alert>
                <Button
                  variant="default"
                  size="sm"
                  className="bg-amber-500 hover:bg-amber-600 text-white flex-shrink-0"
                  onClick={() => onEdit && onEdit(question)}
                >
                  <Pencil className="h-4 w-4 mr-1" />
                  Editar Questão
                </Button>
              </div>
            )}
            {question.answer && (
              <div className="space-y-2">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => toggleAnswer(question.id)}
                >
                  {showAnswers[question.id] ? (
                    <>
                      <EyeOff className="h-4 w-4 mr-2" />
                      Ocultar Resposta
                    </>
                  ) : (
                    <>
                      <Eye className="h-4 w-4 mr-2" />
                      Mostrar Resposta
                    </>
                  )}
                </Button>
                {showAnswers[question.id] && (
                  <div className="p-3 bg-green-50 border-l-4 border-green-500 rounded animate-in slide-in-from-top-2">
                    <p className="text-sm">
                      <strong>Resposta:</strong> {question.answer}
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default QuestionList;

