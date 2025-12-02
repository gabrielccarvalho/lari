import { useState } from 'react';
import { extractQuestionsFromPDF } from '../utils/pdfParser';
import './PDFUploader.css';

function PDFUploader({ onQuestionsExtracted, onClose }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [defaultSubject, setDefaultSubject] = useState('');
  const [defaultYear, setDefaultYear] = useState(new Date().getFullYear());

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
    } else {
      alert('Por favor, selecione um arquivo PDF válido.');
    }
  };

  const handleUpload = async () => {
    if (!file) {
      alert('Selecione um arquivo PDF primeiro.');
      return;
    }

    if (!defaultSubject) {
      alert('Por favor, defina um assunto padrão.');
      return;
    }

    setLoading(true);

    try {
      const questions = await extractQuestionsFromPDF(file, {
        subject: defaultSubject,
        year: parseInt(defaultYear),
      });

      if (questions.length === 0) {
        alert('Nenhuma questão foi encontrada no PDF. Tente adicionar questões manualmente.');
      } else {
        onQuestionsExtracted(questions);
        alert(`${questions.length} questão(ões) importada(s) com sucesso!`);
        onClose();
      }
    } catch (error) {
      console.error('Erro ao processar PDF:', error);
      alert('Erro ao processar o PDF. Verifique o arquivo e tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pdf-uploader">
      <h2>Importar Questões de PDF</h2>
      
      <div className="upload-info">
        <p>⚠️ O sistema tentará identificar automaticamente as questões no PDF.</p>
        <p>Defina os valores padrão para as questões importadas:</p>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Assunto Padrão *</label>
          <input
            type="text"
            value={defaultSubject}
            onChange={(e) => setDefaultSubject(e.target.value)}
            placeholder="Ex: Matemática, Português..."
          />
        </div>

        <div className="form-group">
          <label>Ano *</label>
          <input
            type="number"
            value={defaultYear}
            onChange={(e) => setDefaultYear(e.target.value)}
            min="1900"
            max="2100"
          />
        </div>
      </div>

      <div className="file-input-wrapper">
        <input
          type="file"
          accept="application/pdf"
          onChange={handleFileChange}
          id="pdf-upload"
        />
        <label htmlFor="pdf-upload" className="file-label">
          {file ? `📄 ${file.name}` : '📎 Escolher arquivo PDF'}
        </label>
      </div>

      <div className="upload-actions">
        <button
          className="btn btn-secondary"
          onClick={onClose}
          disabled={loading}
        >
          Cancelar
        </button>
        <button
          className="btn btn-primary"
          onClick={handleUpload}
          disabled={loading || !file}
        >
          {loading ? 'Processando...' : 'Importar Questões'}
        </button>
      </div>
    </div>
  );
}

export default PDFUploader;

