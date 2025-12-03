const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

// ==================== QUESTIONS ====================

export const fetchQuestions = async () => {
  const response = await fetch(`${API_BASE_URL}/api/questions`);
  if (!response.ok) throw new Error('Failed to fetch questions');
  return response.json();
};

export const createQuestion = async (question) => {
  const response = await fetch(`${API_BASE_URL}/api/questions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(question),
  });
  if (!response.ok) throw new Error('Failed to create question');
  return response.json();
};

export const createQuestionsBulk = async (questions) => {
  console.log(`📤 API: Enviando ${questions.length} questão(ões) para ${API_BASE_URL}/api/questions/bulk`);
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/questions/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(questions),
    });
    
    console.log(`📥 API: Resposta recebida - Status: ${response.status} ${response.statusText}`);
    
  if (!response.ok) {
    let errorData;
    try {
      errorData = await response.json();
      console.error('❌ API: Erro detalhado do servidor:', JSON.stringify(errorData, null, 2));
    } catch (parseError) {
      const textError = await response.text().catch(() => 'Erro desconhecido');
      console.error('❌ API: Erro não-JSON do servidor:', textError);
      errorData = { error: textError || 'Erro desconhecido' };
    }
    
    // Construir mensagem de erro mais detalhada
    let errorMessage = `Failed to create questions (${response.status})`;
    if (errorData.details) {
      errorMessage = errorData.details;
    } else if (errorData.error) {
      errorMessage = errorData.error;
    } else if (errorData.message) {
      errorMessage = errorData.message;
    }
    
    console.error('❌ API: Mensagem de erro final:', errorMessage);
    throw new Error(errorMessage);
  }
    
    const result = await response.json();
    console.log(`✅ API: ${result.count || questions.length} questão(ões) criada(s) com sucesso`);
    return result;
  } catch (error) {
    console.error('❌ API: Erro na requisição:', error);
    if (error.message) {
      throw error;
    }
    throw new Error(`Erro ao criar questões: ${error.message || 'Erro desconhecido'}`);
  }
};

export const updateQuestion = async (id, question) => {
  const response = await fetch(`${API_BASE_URL}/api/questions/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(question),
  });
  if (!response.ok) throw new Error('Failed to update question');
  return response.json();
};

export const deleteQuestion = async (id) => {
  const response = await fetch(`${API_BASE_URL}/api/questions/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error('Failed to delete question');
  return response.json();
};

export const deleteAllQuestions = async () => {
  const response = await fetch(`${API_BASE_URL}/api/questions`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error('Failed to delete all questions');
  return response.json();
};

// ==================== FLASHCARDS ====================

export const fetchFlashcards = async () => {
  const response = await fetch(`${API_BASE_URL}/api/flashcards`);
  if (!response.ok) throw new Error('Failed to fetch flashcards');
  return response.json();
};

export const createFlashcard = async (flashcard) => {
  const response = await fetch(`${API_BASE_URL}/api/flashcards`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(flashcard),
  });
  if (!response.ok) throw new Error('Failed to create flashcard');
  return response.json();
};

export const createFlashcardsBulk = async (flashcards) => {
  const response = await fetch(`${API_BASE_URL}/api/flashcards/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(flashcards),
  });
  if (!response.ok) throw new Error('Failed to create flashcards');
  return response.json();
};

export const updateFlashcard = async (id, flashcard) => {
  const response = await fetch(`${API_BASE_URL}/api/flashcards/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(flashcard),
  });
  if (!response.ok) throw new Error('Failed to update flashcard');
  return response.json();
};

export const deleteFlashcard = async (id) => {
  const response = await fetch(`${API_BASE_URL}/api/flashcards/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error('Failed to delete flashcard');
  return response.json();
};

export const deleteAllFlashcards = async () => {
  const response = await fetch(`${API_BASE_URL}/api/flashcards`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error('Failed to delete all flashcards');
  return response.json();
};

// ==================== FLASHCARD ACTIVITY ====================

export const fetchFlashcardActivity = async () => {
  const response = await fetch(`${API_BASE_URL}/api/flashcard-activity`);
  if (!response.ok) throw new Error('Failed to fetch flashcard activity');
  return response.json();
};

export const createFlashcardActivity = async (date) => {
  const response = await fetch(`${API_BASE_URL}/api/flashcard-activity`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date }),
  });
  if (!response.ok) throw new Error('Failed to create flashcard activity');
  return response.json();
};

// ==================== STUDY STATS ====================

export const fetchStudyStats = async () => {
  const response = await fetch(`${API_BASE_URL}/api/study-stats`);
  if (!response.ok) throw new Error('Failed to fetch study stats');
  return response.json();
};

export const updateStudyStats = async (stats) => {
  const response = await fetch(`${API_BASE_URL}/api/study-stats`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(stats),
  });
  if (!response.ok) throw new Error('Failed to update study stats');
  return response.json();
};

