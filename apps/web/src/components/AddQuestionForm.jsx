import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

function AddQuestionForm({ onAdd, onClose, onShowUploader, showUploader, pdfUploader }) {
  const [formData, setFormData] = useState({
    text: '',
    subject: '',
    year: new Date().getFullYear(),
    source: '',
    options: ['', '', '', ''],
    answer: '',
    explanation: '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!formData.text) {
      toast.error('Por favor, preencha o texto da questão.');
      return;
    }
    
    const validOptions = formData.options.filter(opt => opt.trim() !== '');
    if (validOptions.length === 0) {
      toast.error('Por favor, adicione pelo menos uma alternativa.');
      return;
    }
    
    if (!formData.answer) {
      toast.error('Por favor, selecione a resposta correta.');
      return;
    }

    const question = {
      text: formData.text,
      subject: formData.subject || null,
      year: formData.year ? parseInt(formData.year) : null,
      source: formData.source || null,
      difficulty: null,
      options: validOptions,
      correctAnswer: formData.answer.trim().toUpperCase(),
      explanation: formData.explanation || null,
    };

    onAdd(question);
    onClose();
  };

  const handleOptionChange = (index, value) => {
    const newOptions = [...formData.options];
    newOptions[index] = value;
    setFormData({ ...formData, options: newOptions });
  };

  const validOptions = formData.options.filter(opt => opt.trim() !== '');

  return (
    <Card className="mb-8">
      <CardHeader>
        <CardTitle>Adicionar Questões</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Seção de Importar PDF */}
        <Card className="bg-muted border-dashed">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Importar de PDF ou DOCX
            </CardTitle>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={onShowUploader}
            >
              {showUploader ? (
                <>
                  <ChevronUp className="h-4 w-4 mr-1" />
                  Ocultar
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4 mr-1" />
                  Mostrar
                </>
              )}{' '}
              Importação
            </Button>
          </CardHeader>
          {showUploader && (
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                Faça upload de um arquivo PDF ou DOCX (Word) para extrair questões automaticamente.
              </p>
              {pdfUploader}
            </CardContent>
          )}
        </Card>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <Separator />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">ou</span>
          </div>
        </div>

        <h3 className="text-lg font-semibold">Adicionar Manualmente</h3>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="text">Texto da Questão *</Label>
            <Textarea
              id="text"
              value={formData.text}
              onChange={(e) => setFormData({ ...formData, text: e.target.value })}
              rows={4}
              placeholder="Digite o enunciado da questão..."
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="subject">Assunto *</Label>
              <Input
                id="subject"
                type="text"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                placeholder="Ex: Matemática, História..."
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="year">Ano</Label>
              <Input
                id="year"
                type="number"
                value={formData.year}
                onChange={(e) => setFormData({ ...formData, year: e.target.value })}
                min="1900"
                max="2100"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="source">Fonte da Prova (opcional)</Label>
            <Input
              id="source"
              type="text"
              value={formData.source}
              onChange={(e) => setFormData({ ...formData, source: e.target.value })}
              placeholder="Ex: ENEM 2023, FUVEST 2022, VUNESP 2021..."
            />
            <p className="text-xs text-muted-foreground italic">
              Indique de qual prova esta questão foi retirada
            </p>
          </div>

          <div className="space-y-2">
            <Label>Alternativas (opcional)</Label>
            <div className="space-y-2">
              {formData.options.map((option, idx) => (
                <Input
                  key={idx}
                  type="text"
                  value={option}
                  onChange={(e) => handleOptionChange(idx, e.target.value)}
                  placeholder={`Alternativa ${String.fromCharCode(65 + idx)}`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="answer">Resposta Correta</Label>
            <Select
              value={formData.answer}
              onValueChange={(value) => setFormData({ ...formData, answer: value })}
              required
            >
              <SelectTrigger id="answer">
                <SelectValue placeholder="Selecione a resposta correta..." />
              </SelectTrigger>
              <SelectContent>
                {validOptions.map((option, idx) => (
                  <SelectItem key={idx} value={String.fromCharCode(65 + idx)}>
                    {String.fromCharCode(65 + idx)} - {option.substring(0, 50)}{option.length > 50 ? '...' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground italic">
              Selecione qual alternativa está correta
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="explanation">Explicação do Erro (opcional)</Label>
            <Textarea
              id="explanation"
              value={formData.explanation}
              onChange={(e) => setFormData({ ...formData, explanation: e.target.value })}
              rows={3}
              placeholder="Explique por que as outras alternativas estão incorretas ou detalhe a resposta correta..."
            />
            <p className="text-xs text-muted-foreground italic">
              Esta explicação será mostrada quando o usuário errar a questão
            </p>
          </div>

          <div className="flex justify-end gap-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit">
              Adicionar Questão
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default AddQuestionForm;

