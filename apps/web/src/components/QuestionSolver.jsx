import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronRight, Scissors, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

function QuestionSolver({ question, onBack, onSetDifficulty, onUpdateStats, onNextQuestion }) {
  const [selectedOption, setSelectedOption] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [showDifficultyMenu, setShowDifficultyMenu] = useState(false);
  const [eliminatedOptions, setEliminatedOptions] = useState([]);
  const [hasDifficulty, setHasDifficulty] = useState(question.difficulty ? true : false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [startTime, setStartTime] = useState(Date.now());

  // Atualizar estado quando a questão mudar
  useEffect(() => {
    setHasDifficulty(question.difficulty ? true : false);
    setSelectedOption(null);
    setShowResult(false);
    setIsCorrect(false);
    setShowDifficultyMenu(false);
    setEliminatedOptions([]);
    setShowExplanation(false);
    setStartTime(Date.now());
  }, [question.id]);

  const handleConfirm = () => {
    if (selectedOption === null) {
      toast.warning('Selecione uma alternativa antes de enviar!');
      return;
    }

    const selectedLetter = String.fromCharCode(65 + selectedOption);
    const correctAnswer = question.correctAnswer || question.answer;
    
    if (!correctAnswer) {
      console.error('Questão não tem resposta correta definida:', question);
      toast.error('Erro: Esta questão não tem resposta correta definida.');
      return;
    }
    
    let normalizedCorrect = String(correctAnswer).trim().toUpperCase().replace(/[()]/g, '');
    const normalizedSelected = selectedLetter.toUpperCase();
    
    let correct = false;
    
    if (normalizedCorrect === normalizedSelected) {
      correct = true;
    } else if (normalizedCorrect.length === 1 && normalizedCorrect.charCodeAt(0) >= 65 && normalizedCorrect.charCodeAt(0) <= 69) {
      const correctIndex = normalizedCorrect.charCodeAt(0) - 65;
      correct = correctIndex === selectedOption;
    } else if (!isNaN(normalizedCorrect)) {
      const correctIndex = parseInt(normalizedCorrect);
      correct = correctIndex === selectedOption;
    }

    setIsCorrect(correct);
    setShowResult(true);
    
    const timeSpent = Math.floor((Date.now() - startTime) / 1000);
    const savedTime = localStorage.getItem('totalStudyTime');
    const currentTotal = savedTime ? parseInt(savedTime) : 0;
    const newTotal = currentTotal + timeSpent;
    localStorage.setItem('totalStudyTime', newTotal.toString());
    
    updateStudyStreak();
    
    if (onUpdateStats) {
      onUpdateStats(question.id, correct);
    }
  };

  const updateStudyStreak = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split('T')[0];
    
    const lastStudyDate = localStorage.getItem('lastStudyDate');
    const currentStreak = localStorage.getItem('studyStreak');
    let streak = currentStreak ? parseInt(currentStreak) : 0;
    
    if (lastStudyDate === todayStr) {
      return;
    }
    
    if (!lastStudyDate) {
      streak = 1;
    } else {
      const lastDate = new Date(lastStudyDate);
      lastDate.setHours(0, 0, 0, 0);
      const daysDiff = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));
      
      if (daysDiff === 1) {
        streak += 1;
      } else if (daysDiff > 1) {
        streak = 1;
      } else {
        return;
      }
    }
    
    localStorage.setItem('lastStudyDate', todayStr);
    localStorage.setItem('studyStreak', streak.toString());
  };

  const handleEliminateOption = (index) => {
    if (showResult) return;
    
    if (eliminatedOptions.includes(index)) {
      setEliminatedOptions(eliminatedOptions.filter(i => i !== index));
    } else {
      setEliminatedOptions([...eliminatedOptions, index]);
    }
  };

  const handleSetDifficulty = (difficulty) => {
    if (onSetDifficulty) {
      onSetDifficulty(question.id, difficulty);
      setHasDifficulty(true);
      setShowDifficultyMenu(false);
    }
  };

  const handleNext = () => {
    if (onNextQuestion) {
      onNextQuestion(question);
    } else {
      onBack();
    }
  };

  const getDifficultyColor = (difficulty) => {
    const lower = String(difficulty).toLowerCase();
    if (lower === 'fácil' || lower === 'easy') return 'bg-green-100 text-green-800 border-green-200';
    if (lower === 'médio' || lower === 'medium') return 'bg-amber-100 text-amber-800 border-amber-200';
    if (lower === 'difícil' || lower === 'hard') return 'bg-red-100 text-red-800 border-red-200';
    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getDifficultyLabel = (difficulty) => {
    const lower = String(difficulty).toLowerCase();
    if (lower === 'easy') return '🟢 Fácil';
    if (lower === 'medium') return '🟡 Média';
    if (lower === 'hard') return '🔴 Difícil';
    return difficulty;
  };

  return (
    <div className="max-w-4xl mx-auto p-8">
      <div className="flex justify-between items-center mb-8">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>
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
              {getDifficultyLabel(question.difficulty)}
            </Badge>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-8 space-y-8">
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold text-indigo-600">Questão</h2>
            <p className="text-lg leading-relaxed">{question.text}</p>
          </div>

          {question.options && question.options.length > 0 ? (
            <div className="space-y-4">
              <h3 className="text-xl font-semibold">Alternativas</h3>
              <div className="space-y-3">
                {question.options.map((option, idx) => {
                  const isSelected = selectedOption === idx;
                  const isEliminated = eliminatedOptions.includes(idx);
                  const isCorrectOption = showResult && isSelected && isCorrect;
                  const isIncorrectOption = showResult && isSelected && !isCorrect;
                  
                  return (
                    <div key={idx} className="flex items-center gap-2">
                      <Button
                        variant={isSelected ? "default" : "outline"}
                        className={cn(
                          "flex-1 justify-start h-auto p-4 text-left",
                          isEliminated && "opacity-50 line-through",
                          isCorrectOption && "bg-green-500 hover:bg-green-600 text-white",
                          isIncorrectOption && "bg-red-500 hover:bg-red-600 text-white",
                          showResult && !isSelected && "cursor-default"
                        )}
                        onClick={() => {
                          if (!showResult && !isEliminated) {
                            setSelectedOption(idx);
                          }
                        }}
                        disabled={showResult}
                      >
                        <span className="font-semibold mr-3 min-w-[30px]">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="flex-1">{option}</span>
                      </Button>
                      {!showResult && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className={cn(
                            "h-10 w-10",
                            isEliminated && "bg-red-100 text-red-600"
                          )}
                          onClick={() => handleEliminateOption(idx)}
                          title={isEliminated ? 'Desfazer eliminação' : 'Eliminar alternativa'}
                        >
                          <Scissors className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <Alert>
              <AlertDescription>
                Esta questão não possui alternativas cadastradas.
                {question.answer && (
                  <div className="mt-2 p-2 bg-green-50 rounded">
                    <strong>Resposta:</strong> {question.answer}
                  </div>
                )}
              </AlertDescription>
            </Alert>
          )}

          {!showResult && question.options && question.options.length > 0 && selectedOption !== null && (
            <div className="flex justify-center">
              <Button size="lg" onClick={handleConfirm} className="px-8">
                Enviar Resposta
              </Button>
            </div>
          )}

          {showResult && (
            <Alert className={cn(
              "border-2",
              isCorrect ? "bg-green-50 border-green-500" : "bg-red-50 border-red-500"
            )}>
              <div className="flex items-center gap-2 mb-4">
                {isCorrect ? (
                  <Check className="h-6 w-6 text-green-600" />
                ) : (
                  <X className="h-6 w-6 text-red-600" />
                )}
                <AlertDescription className={cn(
                  "text-lg font-semibold",
                  isCorrect ? "text-green-800" : "text-red-800"
                )}>
                  {isCorrect ? '✅ Parabéns! Você acertou!' : '❌ Ops! Você errou!'}
                </AlertDescription>
              </div>
              
              {!isCorrect && (question.correctAnswer || question.answer) && (
                <div className="mt-4 p-4 bg-white rounded border-2 border-green-500">
                  <p className="text-sm font-medium text-muted-foreground mb-1">Resposta correta:</p>
                  <p className="text-xl font-bold text-green-700">
                    {question.correctAnswer || question.answer}
                  </p>
                </div>
              )}

              {!isCorrect && question.explanation && (
                <div className="mt-4 p-4 bg-white rounded border">
                  <h4 className="font-semibold mb-2">Explicação:</h4>
                  <p className="text-sm">{question.explanation}</p>
                </div>
              )}
              
              <div className="flex items-center gap-4 mt-6">
                {!hasDifficulty && (
                  <DropdownMenu open={showDifficultyMenu} onOpenChange={setShowDifficultyMenu}>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline">
                        Avaliar Dificuldade
                        {showDifficultyMenu ? (
                          <ChevronDown className="h-4 w-4 ml-2" />
                        ) : (
                          <ChevronRight className="h-4 w-4 ml-2" />
                        )}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem onClick={() => handleSetDifficulty('easy')} className="text-green-700">
                        😊 Fácil
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleSetDifficulty('medium')} className="text-amber-700">
                        😐 Médio
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleSetDifficulty('hard')} className="text-red-700">
                        😰 Difícil
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                
                <Button onClick={handleNext} className="ml-auto">
                  Próxima Questão
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default QuestionSolver;
