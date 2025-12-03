/**
 * Algoritmo SM-2 (SuperMemo 2) para Repetição Espaçada
 * Baseado em: https://super-memory.com/english/ol/sm2.htm
 * 
 * O algoritmo SM-2 calcula intervalos de repetição baseado em:
 * - E-Factor (EF): fator de facilidade do item (1.3 a 2.5)
 * - Qualidade da resposta (q): 0-5
 * - Número de repetições (n)
 */

/**
 * Calcula o novo E-Factor baseado na qualidade da resposta
 * @param {number} oldEF - E-Factor atual
 * @param {number} quality - Qualidade da resposta (0-5)
 * @returns {number} Novo E-Factor
 */
export function calculateNewEFactor(oldEF, quality) {
  // Fórmula: EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
  let newEF = oldEF + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  
  // E-Factor não pode ser menor que 1.3
  if (newEF < 1.3) {
    newEF = 1.3;
  }
  
  return Math.round(newEF * 100) / 100; // Arredondar para 2 casas decimais
}

/**
 * Calcula o próximo intervalo de repetição em dias
 * @param {number} repetition - Número da repetição atual (1, 2, 3, ...)
 * @param {number} eFactor - E-Factor atual
 * @returns {number} Intervalo em dias
 */
export function calculateInterval(repetition, eFactor) {
  if (repetition === 1) {
    return 1; // Primeira repetição: 1 dia
  } else if (repetition === 2) {
    return 6; // Segunda repetição: 6 dias
  } else {
    // Para n > 2: I(n) = I(n-1) * EF
    // Como I(2) = 6, então:
    // I(3) = 6 * EF
    // I(4) = 6 * EF^2
    // I(n) = 6 * EF^(n-2)
    let interval = 6;
    for (let i = 3; i <= repetition; i++) {
      interval = interval * eFactor;
    }
    // Arredondar para cima se for fração
    return Math.ceil(interval);
  }
}

/**
 * Processa uma resposta do flashcard usando o algoritmo SM-2
 * @param {Object} card - Flashcard atual
 * @param {string} difficulty - Dificuldade: 'easy', 'medium', 'hard', 'repeat'
 * @returns {Object} Flashcard atualizado com novos valores SM-2
 */
export function processSM2Response(card, difficulty) {
  // Mapear dificuldade para qualidade (0-5)
  // Baseado no artigo SM-2:
  // 5 - perfect response
  // 4 - correct response after a hesitation
  // 3 - correct response recalled with serious difficulty
  // 2 - incorrect response; where the correct one seemed easy to recall
  // 1 - incorrect response; the correct one remembered
  // 0 - complete blackout
  
  let quality;
  switch (difficulty) {
    case 'easy':
      quality = 4; // Correct response after a hesitation
      break;
    case 'medium':
      quality = 3; // Correct response recalled with serious difficulty
      break;
    case 'hard':
      quality = 2; // Incorrect response; where the correct one seemed easy to recall
      break;
    case 'repeat':
      quality = 1; // Incorrect response; the correct one remembered
      break;
    default:
      quality = 3; // Default
  }
  
  // Inicializar valores se não existirem
  let eFactor = card.eFactor !== undefined ? card.eFactor : 2.5; // E-Factor inicial é 2.5
  let repetition = card.repetition !== undefined ? card.repetition : 0;
  
  // Calcular novo E-Factor PRIMEIRO (antes de reiniciar repetições)
  eFactor = calculateNewEFactor(eFactor, quality);
  
  // Se qualidade < 3, reiniciar repetições (conforme algoritmo SM-2)
  if (quality < 3) {
    repetition = 0;
  } else {
    // Incrementar número de repetições
    repetition = repetition + 1;
  }
  
  // Calcular novo intervalo
  let interval = 0;
  if (repetition > 0) {
    interval = calculateInterval(repetition, eFactor);
  }
  // Se repetition é 0 (reiniciou), interval fica 0 (revisar hoje)
  
  // Calcular próxima data de revisão
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const nextReviewDate = new Date(today);
  
  if (interval > 0) {
    nextReviewDate.setDate(today.getDate() + interval);
  }
  // Se interval é 0, nextReviewDate fica como hoje
  
  return {
    ...card,
    eFactor,
    repetition,
    interval,
    nextReviewDate: nextReviewDate.toISOString().split('T')[0],
    lastReviewed: today.toISOString().split('T')[0],
    difficulty: quality >= 3 ? difficulty : card.difficulty, // Só atualiza difficulty se qualidade >= 3
  };
}

/**
 * Inicializa um novo flashcard com valores padrão do SM-2
 * @param {Object} card - Flashcard base
 * @returns {Object} Flashcard com campos SM-2 inicializados
 */
export function initializeSM2Card(card) {
  return {
    ...card,
    eFactor: 2.5, // E-Factor inicial
    repetition: 0, // Nenhuma repetição ainda
    interval: 0, // Intervalo inicial
    nextReviewDate: new Date().toISOString().split('T')[0], // Revisar hoje
    lastReviewed: null,
  };
}

/**
 * Migra flashcards antigos para a nova estrutura SM-2
 * @param {Array} oldCards - Array de flashcards antigos
 * @returns {Array} Array de flashcards migrados
 */
export function migrateToSM2(oldCards) {
  return oldCards.map(card => {
    // Se já tem campos SM-2, manter
    if (card.eFactor !== undefined) {
      return card;
    }
    
    // Migrar card antigo
    const migrated = initializeSM2Card(card);
    
    // Se tinha nextReviewDate, manter
    if (card.nextReviewDate) {
      migrated.nextReviewDate = card.nextReviewDate;
    }
    
    return migrated;
  });
}

