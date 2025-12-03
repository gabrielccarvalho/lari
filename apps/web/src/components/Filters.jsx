import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

function Filters({
  subjects,
  years,
  selectedSubjects,
  selectedYears,
  selectedDifficulties,
  showOnlyWrong,
  wrongQuestionsCount,
  onSubjectsChange,
  onYearsChange,
  onDifficultiesChange,
  onShowOnlyWrongChange,
}) {
  const toggleSubject = (subject) => {
    if (selectedSubjects.includes(subject)) {
      onSubjectsChange(selectedSubjects.filter((s) => s !== subject));
    } else {
      onSubjectsChange([...selectedSubjects, subject]);
    }
  };

  const toggleYear = (year) => {
    if (selectedYears.includes(year)) {
      onYearsChange(selectedYears.filter((y) => y !== year));
    } else {
      onYearsChange([...selectedYears, year]);
    }
  };

  const toggleDifficulty = (difficulty) => {
    if (selectedDifficulties.includes(difficulty)) {
      onDifficultiesChange(selectedDifficulties.filter((d) => d !== difficulty));
    } else {
      onDifficultiesChange([...selectedDifficulties, difficulty]);
    }
  };

  const clearFilters = () => {
    onSubjectsChange([]);
    onYearsChange([]);
    onDifficultiesChange([]);
    onShowOnlyWrongChange(false);
  };

  const hasActiveFilters = selectedSubjects.length > 0 || selectedYears.length > 0 || selectedDifficulties.length > 0 || showOnlyWrong;
  const difficulties = ['Fácil', 'Médio', 'Difícil'];

  const getDifficultyColor = (difficulty) => {
    const lower = difficulty.toLowerCase();
    if (lower === 'fácil') return 'bg-green-500 hover:bg-green-600';
    if (lower === 'médio') return 'bg-amber-500 hover:bg-amber-600';
    if (lower === 'difícil') return 'bg-red-500 hover:bg-red-600';
    return '';
  };

  return (
    <Card className="mb-8">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="text-2xl">Filtros</CardTitle>
        {hasActiveFilters && (
          <Button variant="destructive" size="sm" onClick={clearFilters}>
            Limpar Filtros
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        {subjects.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Assuntos</h3>
            <div className="flex flex-wrap gap-2">
              {subjects.map((subject) => (
                <Badge
                  key={subject}
                  variant={selectedSubjects.includes(subject) ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer px-3 py-1 text-sm transition-colors",
                    selectedSubjects.includes(subject) && "bg-primary text-primary-foreground"
                  )}
                  onClick={() => toggleSubject(subject)}
                >
                  {subject}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {years.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Anos</h3>
            <div className="flex flex-wrap gap-2">
              {years.map((year) => (
                <Badge
                  key={year}
                  variant={selectedYears.includes(year) ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer px-3 py-1 text-sm transition-colors",
                    selectedYears.includes(year) && "bg-primary text-primary-foreground"
                  )}
                  onClick={() => toggleYear(year)}
                >
                  {year}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Dificuldade</h3>
          <div className="flex flex-wrap gap-2">
            {difficulties.map((difficulty) => {
              const isActive = selectedDifficulties.includes(difficulty);
              return (
                <Badge
                  key={difficulty}
                  variant={isActive ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer px-3 py-1 text-sm transition-colors text-white",
                    isActive && getDifficultyColor(difficulty),
                    !isActive && "hover:bg-muted"
                  )}
                  onClick={() => toggleDifficulty(difficulty)}
                >
                  {difficulty}
                </Badge>
              );
            })}
          </div>
        </div>

        {wrongQuestionsCount > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Status</h3>
            <div className="flex flex-wrap gap-2">
              <Badge
                variant={showOnlyWrong ? "default" : "outline"}
                className={cn(
                  "cursor-pointer px-3 py-1 text-sm transition-colors",
                  showOnlyWrong && "bg-red-500 hover:bg-red-600 text-white",
                  !showOnlyWrong && "bg-red-50 text-red-700 hover:bg-red-100 border-red-200"
                )}
                onClick={() => onShowOnlyWrongChange(!showOnlyWrong)}
              >
                ❌ Questões Erradas ({wrongQuestionsCount})
              </Badge>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default Filters;

