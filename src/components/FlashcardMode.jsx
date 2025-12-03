import { useEffect, useState } from 'react';
import { processSM2Response } from '../utils/sm2Algorithm';
import './FlashcardMode.css';

function FlashcardMode({ flashcards, onBack, onUpdateFlashcard }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [knownCards, setKnownCards] = useState([]);

  // Filtrar apenas flashcards que estão devidos para revisão (baseado em SM-2)
  const getDueFlashcards = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return flashcards.filter(card => {
      // Se não tem nextReviewDate, deve ser revisado
      if (!card.nextReviewDate) return true;
      
      const reviewDate = new Date(card.nextReviewDate);
      reviewDate.setHours(0, 0, 0, 0);
      
      // Card está devido se a data de revisão é hoje ou passou
      return reviewDate <= today;
    });
  };

  const filteredFlashcards = getDueFlashcards();

  // Ajustar índice se estiver fora dos limites
  useEffect(() => {
    if (filteredFlashcards.length > 0 && currentIndex >= filteredFlashcards.length) {
      setCurrentIndex(0);
    }
    setIsFlipped(false);
  }, [filteredFlashcards.length, currentIndex]);

  const currentCard = filteredFlashcards[currentIndex];

  const handleFlip = () => {
    setIsFlipped(!isFlipped);
  };

  const handleNext = () => {
    if (currentIndex < filteredFlashcards.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      // Se chegou ao último card, verificar se ainda há cards devidos após atualização
      // O useEffect vai atualizar filteredFlashcards e mostrar a tela de conclusão se necessário
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  // Verificar se ainda há flashcards para revisar hoje
  const getFlashcardsToReviewToday = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return flashcards.filter(card => {
      if (!card.nextReviewDate) return true;
      const reviewDate = new Date(card.nextReviewDate);
      reviewDate.setHours(0, 0, 0, 0);
      return reviewDate <= today;
    });
  };


  const handleDifficulty = (difficulty) => {
    if (!knownCards.includes(currentCard.id) && difficulty !== 'repeat') {
      setKnownCards([...knownCards, currentCard.id]);
    }
    
    if (onUpdateFlashcard) {
      // Processar resposta usando algoritmo SM-2
      const updatedCard = processSM2Response(currentCard, difficulty);
      
      onUpdateFlashcard(updatedCard);
    }
    
    if (difficulty !== 'repeat') {
      handleNext();
    } else {
      // Se for repetir, apenas vira o card de volta
      setIsFlipped(false);
    }
  };

  const handleReset = () => {
    setCurrentIndex(0);
    setIsFlipped(false);
    setKnownCards([]);
  };

  if (flashcards.length === 0) {
    return (
      <div className="flashcard-mode">
        <div className="flashcard-header">
          <button className="back-btn" onClick={onBack}>
            ← Voltar
          </button>
        </div>
        <div className="no-flashcards">
          <p>Nenhum flashcard disponível.</p>
          <p>Adicione flashcards no gerenciador para começar a estudar.</p>
        </div>
      </div>
    );
  }

  if (filteredFlashcards.length === 0) {
    return (
      <div className="flashcard-mode">
        <div className="flashcard-header">
          <button className="back-btn" onClick={onBack}>
            ← Voltar
          </button>
        </div>
        <div className="no-flashcards">
          <p>🎉 Não há flashcards para serem revisados no momento!</p>
          <p>Todos os flashcards já foram revisados ou ainda não estão devidos para revisão.</p>
          <button className="back-btn" onClick={onBack} style={{ marginTop: '1rem' }}>
            Voltar para Banco de Flashcards
          </button>
        </div>
      </div>
    );
  }

  if (!currentCard) {
    return null;
  }


  // Se não há currentCard mas há flashcards filtrados, pode ser um problema de índice
  if (!currentCard && filteredFlashcards.length > 0) {
    // Resetar índice e tentar novamente
    if (currentIndex >= filteredFlashcards.length) {
      setCurrentIndex(0);
      return null; // Retornar null para permitir re-render
    }
    return null;
  }

  // Se não há currentCard e não há flashcards filtrados, mas há flashcards totais
  if (!currentCard && filteredFlashcards.length === 0 && flashcards.length > 0) {
    // Já foi tratado acima, mas garantir que não retorne null
    return null;
  }

  if (!currentCard) {
    return null;
  }

  return (
    <div className="flashcard-mode">
      <div className="flashcard-header">
        <div className="header-left">
          <button className="back-btn" onClick={onBack}>
            ← Voltar
          </button>
          <h1 className="page-title">🎴 Flashcards</h1>
        </div>
        <div className="header-right">
          <div className="flashcard-progress">
            <span>Card {currentIndex + 1} de {filteredFlashcards.length}</span>
            <div className="progress-bar">
              <div 
                className="progress-fill" 
                style={{ width: `${((currentIndex + 1) / filteredFlashcards.length) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flashcard-container">
        <div 
          className={`flashcard ${isFlipped ? 'flipped' : ''}`}
          onClick={handleFlip}
        >
          <div className="flashcard-front">
            <div className="card-header">
              <h3 className="card-front-title">Frente</h3>
            </div>
            <div className="card-content">
              <div dangerouslySetInnerHTML={{ __html: currentCard.front }} />
            </div>
            {currentCard.category && (
              <div className="card-footer">
                <span className="badge category">{currentCard.category}</span>
              </div>
            )}
          </div>

          <div className="flashcard-back">
            <div className="card-header">
              <h3 className="card-front-title">Verso</h3>
            </div>
            <div className="card-content">
              <div className="answer-section">
                <div className="correct-answer">
                  <div className="answer-text" dangerouslySetInnerHTML={{ __html: currentCard.back }} />
                </div>
              </div>
            </div>
            <div className="card-footer">
              <div className="action-buttons">
                <button 
                  className="difficulty-btn repeat-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDifficulty('repeat');
                  }}
                >
                  Repetir
                </button>
                <button 
                  className="difficulty-btn easy-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDifficulty('easy');
                  }}
                >
                  Fácil
                </button>
                <button 
                  className="difficulty-btn medium-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDifficulty('medium');
                  }}
                >
                  Médio
                </button>
                <button 
                  className="difficulty-btn hard-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDifficulty('hard');
                  }}
                >
                  Difícil
                </button>
              </div>
              {currentCard.category && (
                <span className="badge category">{currentCard.category}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flashcard-navigation">
        <button
          className="nav-btn"
          onClick={handlePrevious}
          disabled={currentIndex === 0}
        >
          ← Anterior
        </button>
        <button
          className="flip-btn"
          onClick={handleFlip}
        >
          {isFlipped ? 'Ver Questão' : 'Ver Resposta'}
        </button>
        <button
          className="nav-btn"
          onClick={handleNext}
          disabled={currentIndex === filteredFlashcards.length - 1 || !isFlipped}
        >
          Próxima →
        </button>
      </div>
    </div>
  );
}

export default FlashcardMode;

