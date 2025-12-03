import { useState } from 'react';
import './AddQuestionForm.css';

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
      alert('Por favor, preencha o texto da questão.');
      return;
    }
    
    const validOptions = formData.options.filter(opt => opt.trim() !== '');
    if (validOptions.length === 0) {
      alert('Por favor, adicione pelo menos uma alternativa.');
      return;
    }
    
    if (!formData.answer) {
      alert('Por favor, selecione a resposta correta.');
      return;
    }

    const question = {
      text: formData.text,
      subject: formData.subject || null,
      year: formData.year ? parseInt(formData.year) : null,
      source: formData.source || null,
      difficulty: null,
      options: validOptions,
      correctAnswer: formData.answer.trim().toUpperCase(), // Sempre salvar como letra maiúscula (A, B, C, D, E)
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

  return (
    <div className="add-question-form">
      <h2>Adicionar Questões</h2>
      
      {/* Seção de Importar PDF */}
      <div className="import-section">
          <div className="import-header">
          <h3>📄 Importar de PDF ou DOCX</h3>
          <button
            type="button"
            className="btn btn-import-toggle"
            onClick={onShowUploader}
          >
            {showUploader ? '▼ Ocultar' : '▶ Mostrar'} Importação
          </button>
        </div>
        {showUploader && (
          <div className="import-content">
            <p className="import-description">
              Faça upload de um arquivo PDF ou DOCX (Word) para extrair questões automaticamente.
            </p>
            {pdfUploader}
          </div>
        )}
      </div>

      <div className="divider-section">
        <span className="divider-text">ou</span>
      </div>

      <h3 className="form-section-title">Adicionar Manualmente</h3>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Texto da Questão *</label>
          <textarea
            value={formData.text}
            onChange={(e) => setFormData({ ...formData, text: e.target.value })}
            rows="4"
            placeholder="Digite o enunciado da questão..."
            required
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Assunto *</label>
            <input
              type="text"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              placeholder="Ex: Matemática, História..."
              required
            />
          </div>

          <div className="form-group">
            <label>Ano</label>
            <input
              type="number"
              value={formData.year}
              onChange={(e) => setFormData({ ...formData, year: e.target.value })}
              min="1900"
              max="2100"
            />
          </div>
        </div>

        <div className="form-group">
          <label>Fonte da Prova (opcional)</label>
          <input
            type="text"
            value={formData.source}
            onChange={(e) => setFormData({ ...formData, source: e.target.value })}
            placeholder="Ex: ENEM 2023, FUVEST 2022, VUNESP 2021..."
          />
          <small className="form-hint">
            Indique de qual prova esta questão foi retirada
          </small>
        </div>

        <div className="form-group">
          <label>Alternativas (opcional)</label>
          {formData.options.map((option, idx) => (
            <input
              key={idx}
              type="text"
              value={option}
              onChange={(e) => handleOptionChange(idx, e.target.value)}
              placeholder={`Alternativa ${String.fromCharCode(65 + idx)}`}
            />
          ))}
        </div>

        <div className="form-group">
          <label>Resposta Correta</label>
          <select
            value={formData.answer}
            onChange={(e) => setFormData({ ...formData, answer: e.target.value })}
            required
            style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid #ddd', fontSize: '1rem' }}
          >
            <option value="">Selecione a resposta correta...</option>
            {formData.options.filter(opt => opt.trim() !== '').map((option, idx) => (
              <option key={idx} value={String.fromCharCode(65 + idx)}>
                {String.fromCharCode(65 + idx)} - {option.substring(0, 50)}{option.length > 50 ? '...' : ''}
              </option>
            ))}
          </select>
          <small className="form-hint">
            Selecione qual alternativa está correta
          </small>
        </div>

        <div className="form-group">
          <label>Explicação do Erro (opcional)</label>
          <textarea
            value={formData.explanation}
            onChange={(e) => setFormData({ ...formData, explanation: e.target.value })}
            rows="3"
            placeholder="Explique por que as outras alternativas estão incorretas ou detalhe a resposta correta..."
          />
          <small className="form-hint">
            Esta explicação será mostrada quando o usuário errar a questão
          </small>
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary">
            Adicionar Questão
          </button>
        </div>
      </form>
    </div>
  );
}

export default AddQuestionForm;

