import { useState } from 'react';
import './AddQuestionForm.css';

function AddQuestionForm({ onAdd, onClose }) {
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
    
    if (!formData.text || !formData.subject) {
      alert('Por favor, preencha o texto da questão e o assunto.');
      return;
    }

    const question = {
      text: formData.text,
      subject: formData.subject,
      year: parseInt(formData.year),
      source: formData.source || null,
      difficulty: null,
      options: formData.options.filter(opt => opt.trim() !== ''),
      answer: formData.answer || null,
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
      <h2>Adicionar Nova Questão</h2>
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
          <label>Resposta (opcional)</label>
          <input
            type="text"
            value={formData.answer}
            onChange={(e) => setFormData({ ...formData, answer: e.target.value })}
            placeholder="Ex: A, B, C, D ou texto da resposta"
          />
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

