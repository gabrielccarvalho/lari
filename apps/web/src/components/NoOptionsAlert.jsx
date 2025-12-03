import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FileEdit } from 'lucide-react';

function NoOptionsAlert({ count, onEdit, onClose }) {
  if (count === 0) return null;

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            ⚠️ Questões sem Alternativas
          </DialogTitle>
          <DialogDescription>
            Você tem <strong>{count}</strong> questão{count !== 1 ? 'ões' : ''} sem alternativas cadastradas.
          </DialogDescription>
        </DialogHeader>
        <Alert className="bg-amber-50 border-amber-200">
          <AlertDescription className="text-amber-800">
            Adicione alternativas para poder resolver essas questões.
          </AlertDescription>
        </Alert>
        <div className="flex justify-end gap-3 mt-4">
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
          <Button onClick={onEdit}>
            <FileEdit className="h-4 w-4 mr-2" />
            Editar Questões
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default NoOptionsAlert;

