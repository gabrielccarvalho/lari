import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import './QuestionManager.css';

function QuestionManager({ questions, onUpdate, onDelete, onBack }) {
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [filteredQuestions, setFilteredQuestions] = useState(questions);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [showNewSubjectInput, setShowNewSubjectInput] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [filterNoOptions, setFilterNoOptions] = useState(false);

  useEffect(() => {
    // Verificar se há uma questão específica para editar
    const editQuestionId = sessionStorage.getItem('editQuestionId');
    if (editQuestionId) {
      const questionToEdit = questions.find(q => q.id === editQuestionId);
      if (questionToEdit) {
        handleEdit(questionToEdit);
      }
      // Limpar o sessionStorage após usar
      sessionStorage.removeItem('editQuestionId');
    }

    // Verificar se deve filtrar apenas questões sem alternativas
    const shouldFilterNoOptions = sessionStorage.getItem('filterNoOptions');
    if (shouldFilterNoOptions === 'true') {
      setFilterNoOptions(true);
      sessionStorage.removeItem('filterNoOptions');
    }
  }, [questions]);

  useEffect(() => {
    let filtered = [...questions];

    // Aplicar filtro de questões sem alternativas primeiro
    if (filterNoOptions) {
      filtered = filtered.filter(q => !q.options || q.options.length === 0);
    }

    if (searchTerm) {
      filtered = filtered.filter(q =>
        q.text.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (q.source && q.source.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    if (filterSubject) {
      filtered = filtered.filter(q => q.subject === filterSubject);
    }

    if (filterYear) {
      filtered = filtered.filter(q => q.year === parseInt(filterYear));
    }

    setFilteredQuestions(filtered);
  }, [searchTerm, filterSubject, filterYear, filterNoOptions, questions]);

  const handleEdit = (question) => {
    // Garantir que options seja sempre um array
    const questionWithOptions = {
      ...question,
      options: question.options && Array.isArray(question.options) ? question.options : []
    };
    setEditingQuestion(questionWithOptions);
    setShowNewSubjectInput(false);
    setNewSubject('');
  };

  const handleSave = () => {
    // Se estiver adicionando um novo assunto, usar o valor do input
    const subjectValue = showNewSubjectInput && newSubject.trim() 
      ? newSubject.trim() 
      : editingQuestion.subject;

    if (!editingQuestion.text || !subjectValue) {
      toast.error('Por favor, preencha o texto da questão e o assunto.');
      return;
    }

    const updatedQuestion = {
      ...editingQuestion,
      subject: subjectValue,
      year: parseInt(editingQuestion.year),
      options: (editingQuestion.options || []).filter(opt => opt && opt.trim() !== ''),
    };

    onUpdate(updatedQuestion);
    setEditingQuestion(null);
    setShowNewSubjectInput(false);
    setNewSubject('');
  };

  const handleCancel = () => {
    setEditingQuestion(null);
    setShowNewSubjectInput(false);
    setNewSubject('');
  };

  const handleSubjectChange = (e) => {
    const value = e.target.value;
    if (value === '__new__') {
      setShowNewSubjectInput(true);
      setNewSubject('');
    } else {
      setShowNewSubjectInput(false);
      setNewSubject('');
      setEditingQuestion({ ...editingQuestion, subject: value });
    }
  };

  const handleDelete = (id) => {
    if (window.confirm('Tem certeza que deseja excluir esta questão?')) {
      onDelete(id);
    }
  };

  const handleOptionChange = (index, value) => {
    const newOptions = [...editingQuestion.options];
    while (newOptions.length <= index) {
      newOptions.push('');
    }
    newOptions[index] = value;
    setEditingQuestion({ ...editingQuestion, options: newOptions });
  };

  const handleAddOption = () => {
    setEditingQuestion({
      ...editingQuestion,
      options: [...editingQuestion.options, '']
    });
  };

  const handleRemoveOption = (index) => {
    const newOptions = editingQuestion.options.filter((_, i) => i !== index);
    setEditingQuestion({ ...editingQuestion, options: newOptions });
  };

  const subjects = [...new Set(questions.map(q => q.subject))].sort();
  const years = [...new Set(questions.map(q => q.year))].sort((a, b) => b - a);

  return (
    <div className="question-manager">
      <div className="manager-header">
        <button className="back-btn" onClick={onBack}>
          ← Voltar
        </button>
        <h1>📚 Gerenciar Questões</h1>
        <div className="header-info">
          <span className="question-count">{questions.length} questão{questions.length !== 1 ? 'ões' : ''}</span>
        </div>
      </div>

      <div className="manager-content">
        {/* Filtros */}
        <div className="filters-section">
          <div className="filter-group">
            <input
              type="text"
              placeholder="🔍 Buscar por texto ou fonte..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
          <div className="filter-row">
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos os assuntos</option>
              {subjects.map(subject => (
                <option key={subject} value={subject}>{subject}</option>
              ))}
            </select>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos os anos</option>
              {years.map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
            {(searchTerm || filterSubject || filterYear) && (
              <button
                className="clear-filters-btn"
                onClick={() => {
                  setSearchTerm('');
                  setFilterSubject('');
                  setFilterYear('');
                }}
              >
                Limpar Filtros
              </button>
            )}
          </div>
        </div>

        {/* Lista de Questões */}
        <div className="questions-list">
          {filteredQuestions.length === 0 ? (
            <div className="empty-state">
              <p>Nenhuma questão encontrada.</p>
            </div>
          ) : (
            filteredQuestions.map((question) => (
              <div key={question.id} className="question-card">
                {editingQuestion && editingQuestion.id === question.id ? (
                  <div className="edit-form">
                    <div className="form-group">
                      <label>Texto da Questão *</label>
                      <textarea
                        value={editingQuestion.text}
                        onChange={(e) => setEditingQuestion({ ...editingQuestion, text: e.target.value })}
                        rows="4"
                        className="form-input"
                      />
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label>Assunto *</label>
                        {!showNewSubjectInput ? (
                          <select
                            value={editingQuestion.subject || ''}
                            onChange={handleSubjectChange}
                            className="form-input"
                            required
                          >
                            <option value="">Selecione um assunto...</option>
                            {subjects.map(subject => (
                              <option key={subject} value={subject}>{subject}</option>
                            ))}
                            <option value="__new__">➕ Adicionar novo assunto...</option>
                          </select>
                        ) : (
                          <div className="new-subject-input-group">
                            <input
                              type="text"
                              value={newSubject}
                              onChange={(e) => setNewSubject(e.target.value)}
                              className="form-input"
                              placeholder="Digite o novo assunto..."
                              autoFocus
                            />
                            <button
                              type="button"
                              className="cancel-new-subject-btn"
                              onClick={() => {
                                setShowNewSubjectInput(false);
                                setNewSubject('');
                              }}
                              title="Cancelar"
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="form-group">
                        <label>Ano</label>
                        <input
                          type="number"
                          value={editingQuestion.year}
                          onChange={(e) => setEditingQuestion({ ...editingQuestion, year: e.target.value })}
                          className="form-input"
                          min="1900"
                          max="2100"
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Fonte da Prova</label>
                      <input
                        type="text"
                        value={editingQuestion.source || ''}
                        onChange={(e) => setEditingQuestion({ ...editingQuestion, source: e.target.value })}
                        className="form-input"
                        placeholder="Ex: ENEM 2023"
                      />
                    </div>

                    <div className="form-group">
                      <label>Alternativas</label>
                      {(!editingQuestion.options || editingQuestion.options.length === 0) && (
                        <p style={{ 
                          fontSize: '0.9rem', 
                          color: '#6b7280', 
                          fontStyle: 'italic',
                          marginBottom: '0.5rem'
                        }}>
                          Esta questão não possui alternativas. Adicione alternativas abaixo.
                        </p>
                      )}
                      {(editingQuestion.options || []).map((option, idx) => (
                        <div key={idx} className="option-input-group">
                          <span className="option-label">{String.fromCharCode(65 + idx)})</span>
                          <input
                            type="text"
                            value={option}
                            onChange={(e) => handleOptionChange(idx, e.target.value)}
                            className="form-input option-input"
                            placeholder={`Alternativa ${String.fromCharCode(65 + idx)}`}
                          />
                          <button
                            type="button"
                            className="remove-option-btn"
                            onClick={() => handleRemoveOption(idx)}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="add-option-btn"
                        onClick={handleAddOption}
                      >
                        + Adicionar Alternativa
                      </button>
                    </div>

                    <div className="form-group">
                      <label>Resposta Correta</label>
                      <div className="answer-select-wrapper">
                        <select
                          value={editingQuestion.answer || ''}
                          onChange={(e) => setEditingQuestion({ ...editingQuestion, answer: e.target.value })}
                          className="form-input answer-select"
                        >
                          <option value="">Selecione a resposta correta...</option>
                          {editingQuestion.options.map((_, idx) => (
                            <option key={idx} value={String.fromCharCode(65 + idx)}>
                              Alternativa {String.fromCharCode(65 + idx)}
                            </option>
                          ))}
                        </select>
                        {editingQuestion.answer && (
                          <span className="answer-indicator">
                            ✓ {editingQuestion.answer}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Explicação (opcional)</label>
                      <textarea
                        value={editingQuestion.explanation || ''}
                        onChange={(e) => setEditingQuestion({ ...editingQuestion, explanation: e.target.value })}
                        rows="3"
                        className="form-input"
                        placeholder="Explicação da resposta..."
                      />
                    </div>

                    <div className="form-actions">
                      <button className="save-btn" onClick={handleSave}>
                        💾 Salvar
                      </button>
                      <button className="cancel-btn" onClick={handleCancel}>
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="question-header">
                      <div className="question-meta">
                        <span className="question-subject">{question.subject}</span>
                        <span className="question-year">{question.year}</span>
                        {question.source && (
                          <span className="question-source">{question.source}</span>
                        )}
                        {question.difficulty && (
                          <span className={`question-difficulty ${question.difficulty}`}>
                            {question.difficulty === 'easy' ? 'Fácil' : question.difficulty === 'medium' ? 'Médio' : 'Difícil'}
                          </span>
                        )}
                      </div>
                      <div className="question-actions">
                        <button
                          className="edit-btn"
                          onClick={() => handleEdit(question)}
                          title="Editar questão"
                        >
                          ✏️ Editar
                        </button>
                        <button
                          className="delete-btn"
                          onClick={() => handleDelete(question.id)}
                          title="Excluir questão"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                    <div className="question-text">{question.text}</div>
                    {question.options && question.options.length > 0 && (
                      <div className="question-options">
                        {question.options.map((option, idx) => (
                          <div
                            key={idx}
                            className={`option-item ${question.answer === String.fromCharCode(65 + idx) ? 'correct' : ''}`}
                          >
                            <span className="option-letter">{String.fromCharCode(65 + idx)})</span>
                            <span className="option-text">{option}</span>
                            {question.answer === String.fromCharCode(65 + idx) && (
                              <span className="correct-badge">✓</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {question.explanation && (
                      <div className="question-explanation">
                        <strong>Explicação:</strong> {question.explanation}
                      </div>
                    )}
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default QuestionManager;

