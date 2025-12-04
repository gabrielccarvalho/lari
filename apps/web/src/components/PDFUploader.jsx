import mammoth from 'mammoth';
import { useState } from 'react';
import { toast } from 'sonner';
import { applyAnswerKey, extractAnswerKeyFromFile } from '../utils/answerKeyParser';
import { extractTextFromPDF } from '../utils/pdfParser';
import './PDFUploader.css';

function PDFUploader({ onQuestionsExtracted, onClose }) {
  const [file, setFile] = useState(null);
  const [answerKeyFile, setAnswerKeyFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [identifyingAnswers, setIdentifyingAnswers] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [progress, setProgress] = useState({ stage: '', percentage: 0 });
  const [defaultSubject, setDefaultSubject] = useState('');
  const [defaultYear, setDefaultYear] = useState(new Date().getFullYear());

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      const isPDF = selectedFile.type === 'application/pdf';
      const isDOCX = selectedFile.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                     selectedFile.name.toLowerCase().endsWith('.docx');
      const isImage = selectedFile.type === 'image/jpeg' || 
                     selectedFile.type === 'image/jpg' ||
                     selectedFile.name.toLowerCase().endsWith('.jpg') ||
                     selectedFile.name.toLowerCase().endsWith('.jpeg');
      
      if (isPDF || isDOCX || isImage) {
        setFile(selectedFile);
      } else {
        toast.error('Por favor, selecione um arquivo PDF, DOCX ou JPG válido.');
      }
    }
  };

  const handleAnswerKeyFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      const isPDF = selectedFile.type === 'application/pdf';
      const isDOCX = selectedFile.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                     selectedFile.name.toLowerCase().endsWith('.docx');
      
      if (isPDF || isDOCX) {
        setAnswerKeyFile(selectedFile);
      } else {
        toast.error('Por favor, selecione um arquivo PDF ou DOCX válido para o gabarito.');
      }
    }
  };

  const transcribeTextWithAI = async (text) => {
    try {
      setTranscribing(true);
      setProgress({ stage: 'Transcrevendo texto com IA...', percentage: 10 });
      
      if (!text || text.trim().length === 0) {
        console.warn('⚠️ Texto vazio para transcrição');
        return text;
      }
      
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
      
      console.log(`📤 Enviando ${text.length} caracteres para transcrição...`);
      
      const response = await fetch(`${API_BASE_URL}/api/transcribe-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (response.ok) {
        const data = await response.json();
        const transcribed = data.transcribedText || text;
        console.log(`✅ Transcrição concluída: ${transcribed.length} caracteres`);
        setProgress({ stage: 'Texto transcrito com sucesso!', percentage: 30 });
        return transcribed;
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.warn('⚠️ Erro ao transcrever texto, usando texto original:', response.status, errorData);
        return text;
      }
    } catch (error) {
      console.warn('⚠️ Erro ao transcrever texto, usando texto original:', error);
      return text;
    } finally {
      setTranscribing(false);
    }
  };

  const identifyAnswersWithAI = async (questions) => {
    try {
      setIdentifyingAnswers(true);
      setProgress({ stage: 'Identificando respostas corretas...', percentage: 80 });
      
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
      
      const response = await fetch(`${API_BASE_URL}/api/identify-answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questions }),
      });

      if (response.ok) {
        const data = await response.json();
        setProgress({ stage: 'Respostas identificadas!', percentage: 90 });
        return data.questions || questions;
      } else {
        console.warn('Erro ao identificar respostas com IA, mantendo questões originais');
        return questions;
      }
    } catch (error) {
      console.warn('Erro ao identificar respostas com IA:', error);
      return questions;
    } finally {
      setIdentifyingAnswers(false);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      toast.warning('Selecione um arquivo primeiro.');
      return;
    }

    if (!defaultSubject) {
      toast.warning('Por favor, defina um assunto padrão.');
      return;
    }

    setLoading(true);
    setProgress({ stage: 'Extraindo texto do arquivo...', percentage: 5 });

    try {
      const isPDF = file.type === 'application/pdf';
      const isDOCX = file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                     file.name.toLowerCase().endsWith('.docx');
      const isImage = file.type === 'image/jpeg' || 
                     file.type === 'image/jpg' ||
                     file.name.toLowerCase().endsWith('.jpg') ||
                     file.name.toLowerCase().endsWith('.jpeg');
      
      // Extrair texto bruto primeiro
      let rawText = '';
      if (isPDF) {
        setProgress({ stage: 'Lendo arquivo PDF...', percentage: 10 });
        try {
          rawText = await extractTextFromPDF(file);
          console.log(`✅ Texto PDF extraído: ${rawText.length} caracteres`);
        } catch (error) {
          console.error('❌ Erro ao extrair texto do PDF:', error);
          throw new Error(`Erro ao ler arquivo PDF: ${error.message || 'Erro desconhecido'}`);
        }
      } else if (isDOCX) {
        setProgress({ stage: 'Lendo arquivo DOCX...', percentage: 10 });
        try {
          const arrayBuffer = await file.arrayBuffer();
          console.log(`📦 ArrayBuffer do DOCX: ${arrayBuffer.byteLength} bytes`);
          
          const result = await mammoth.extractRawText({ arrayBuffer });
          rawText = result.value || '';
          
          if (!rawText || rawText.trim().length === 0) {
            console.warn('⚠️ Texto extraído do DOCX está vazio');
            throw new Error('Não foi possível extrair texto do arquivo DOCX. O arquivo pode estar corrompido ou vazio.');
          }
          
          console.log(`✅ Texto DOCX extraído: ${rawText.length} caracteres`);
          console.log(`📄 Primeiros 200 caracteres: ${rawText.substring(0, 200)}...`);
        } catch (error) {
          console.error('❌ Erro ao extrair texto do DOCX:', error);
          throw new Error(`Erro ao ler arquivo DOCX: ${error.message || 'Erro desconhecido'}`);
        }
      } else if (isImage) {
        setProgress({ stage: 'Processando imagem com IA...', percentage: 10 });
        try {
          // Converter imagem para base64
          const base64Image = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const base64 = reader.result.split(',')[1];
              resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          
          // Enviar para o backend processar a imagem
          const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
          const response = await fetch(`${API_BASE_URL}/api/extract-questions-from-image`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              image: base64Image,
              defaults: {
                subject: defaultSubject,
                year: parseInt(defaultYear),
              }
            }),
          });
          
          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || 'Erro ao processar imagem');
          }
          
          const data = await response.json();
          if (data.questions && Array.isArray(data.questions) && data.questions.length > 0) {
            console.log(`✅ ${data.questions.length} questão(ões) extraída(s) da imagem`);
            setProgress({ stage: `${data.questions.length} questão(ões) identificada(s)!`, percentage: 60 });
            
            // Aplicar gabarito se fornecido
            let questions = data.questions;
            if (answerKeyFile) {
              try {
                setProgress({ stage: 'Processando arquivo de gabarito...', percentage: 65 });
                const answerKey = await extractAnswerKeyFromFile(answerKeyFile);
                questions = applyAnswerKey(questions, answerKey);
                setProgress({ stage: 'Gabarito aplicado às questões!', percentage: 70 });
                console.log('Gabarito aplicado às questões');
              } catch (error) {
                console.warn('Erro ao processar gabarito:', error);
                toast.warning('Aviso: Não foi possível processar o arquivo de gabarito. As questões serão importadas sem respostas ou com identificação automática.');
              }
            }
            
            // Identificar respostas automaticamente para questões sem resposta
            const questionsWithoutAnswers = questions.filter(q => !q.correctAnswer);
            if (questionsWithoutAnswers.length > 0) {
              try {
                console.log(`Identificando respostas automaticamente para ${questionsWithoutAnswers.length} questão(ões)...`);
                const questionsWithAIAnswers = await identifyAnswersWithAI(questionsWithoutAnswers);
                
                if (questionsWithAIAnswers && Array.isArray(questionsWithAIAnswers)) {
                  questions = questions.map(q => {
                    const aiQuestion = questionsWithAIAnswers.find(aq => 
                      aq && aq.text === q.text && aq.options && q.options && 
                      JSON.stringify(aq.options) === JSON.stringify(q.options)
                    );
                    return aiQuestion && aiQuestion.correctAnswer ? aiQuestion : q;
                  });
                }
              } catch (error) {
                console.warn('Erro ao identificar respostas com IA, continuando sem respostas:', error);
              }
            }
            
            // Normalizar questões
            const normalizedQuestions = questions.map((q, idx) => {
              if (!q.options) {
                q.options = [];
              } else if (!Array.isArray(q.options)) {
                console.warn(`Questão ${idx + 1}: 'options' não é array, convertendo...`, q.options);
                q.options = [];
              } else {
                q.options = q.options.filter(opt => 
                  opt !== null && 
                  opt !== undefined && 
                  typeof opt === 'string' && 
                  opt.trim().length > 0
                );
              }
              
              if (!q.text || typeof q.text !== 'string') {
                q.text = '';
              } else {
                q.text = q.text.trim();
              }
              
              return q;
            });
            
            const validQuestions = normalizedQuestions.filter((q, idx) => {
              if (!q) {
                console.warn(`Questão ${idx + 1}: Objeto vazio ou undefined`);
                return false;
              }
              
              if (!q.text || q.text.length === 0) {
                console.warn(`Questão ${idx + 1}: Sem texto válido`);
                return false;
              }
              
              return true;
            });
            
            if (validQuestions.length === 0) {
              toast.error('Nenhuma questão válida foi encontrada na imagem.');
              setLoading(false);
              return;
            }
            
            const questionsWithAnswers = validQuestions.filter(q => q.correctAnswer).length;
            const totalQuestions = validQuestions.length;
            
            setProgress({ stage: 'Salvando questões no banco de dados...', percentage: 95 });
            console.log(`Enviando ${totalQuestions} questão(ões) válida(s) para o banco de dados...`);
            
            await onQuestionsExtracted(validQuestions);
            setProgress({ stage: 'Concluído!', percentage: 100 });
            toast.success(`${totalQuestions} questão(ões) importada(s) com sucesso! ${questionsWithAnswers > 0 ? `${questionsWithAnswers} com resposta identificada.` : 'Tente importar um gabarito ou as respostas serão identificadas automaticamente.'}`);
            onClose();
            return;
          } else {
            throw new Error('Nenhuma questão foi encontrada na imagem');
          }
        } catch (error) {
          console.error('❌ Erro ao processar imagem:', error);
          throw new Error(`Erro ao processar imagem: ${error.message || 'Erro desconhecido'}`);
        }
      } else {
        toast.error('Formato de arquivo não suportado. Use PDF, DOCX ou JPG.');
        setLoading(false);
        return;
      }
      
      if (!rawText || rawText.trim().length === 0) {
        toast.error('Não foi possível extrair texto do arquivo. Verifique se o arquivo não está corrompido ou vazio.');
        setLoading(false);
        return;
      }

      // Transcrever texto com IA para melhorar qualidade
      setProgress({ stage: 'Transcrevendo texto com IA para melhor identificação...', percentage: 20 });
      let transcribedText = '';
      try {
        transcribedText = await transcribeTextWithAI(rawText);
        if (!transcribedText || transcribedText.trim().length === 0) {
          console.warn('⚠️ Transcrição retornou texto vazio, usando texto original');
          transcribedText = rawText;
        }
        console.log(`✅ Texto transcrito: ${transcribedText.length} caracteres`);
      } catch (error) {
        console.warn('⚠️ Erro na transcrição, usando texto original:', error);
        transcribedText = rawText; // Usa texto original se transcrição falhar
      }

      // Extrair questões do texto transcrito usando IA
      setProgress({ stage: 'Identificando questões no texto com IA...', percentage: 50 });
      let questions = [];
      
      // Tentar usar IA para extrair questões
      try {
        const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
        const response = await fetch(`${API_BASE_URL}/api/extract-questions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            text: transcribedText, 
            defaults: {
              subject: defaultSubject,
              year: parseInt(defaultYear),
            }
          }),
        });

        if (response.ok) {
          const data = await response.json();
          console.log('📦 Resposta completa da IA:', JSON.stringify(data, null, 2));
          if (data.questions && Array.isArray(data.questions) && data.questions.length > 0) {
            questions = data.questions;
            console.log(`✅ ${questions.length} questão(ões) recebida(s) da IA`);
            console.log('📋 Primeira questão exemplo:', JSON.stringify(questions[0], null, 2));
            setProgress({ stage: `${questions.length} questão(ões) identificada(s)!`, percentage: 60 });
          } else {
            console.warn('⚠️ IA retornou array vazio ou sem questões');
            console.log('Dados recebidos:', JSON.stringify(data, null, 2));
          }
        } else {
          const errorData = await response.json().catch(() => ({}));
          console.error('❌ Erro na resposta da IA:', response.status, errorData);
          console.error('Status text:', response.statusText);
        }
      } catch (aiError) {
        console.warn('Erro ao usar IA para extrair questões:', aiError);
      }

      // Fallback para método manual se IA não funcionar
      if (questions.length === 0) {
        setProgress({ stage: 'Usando método manual de extração...', percentage: 40 });
        try {
          if (isPDF) {
            const { parseQuestions } = await import('../utils/pdfParser');
            questions = parseQuestions(transcribedText, {
              subject: defaultSubject,
              year: parseInt(defaultYear),
            });
          } else {
            const { extractQuestionsFromText } = await import('../utils/docxParser');
            questions = extractQuestionsFromText(transcribedText, {
              subject: defaultSubject,
              year: parseInt(defaultYear),
            });
          }
          console.log(`📋 Método manual encontrou ${questions.length} questão(ões)`);
          if (questions.length > 0) {
            console.log('📋 Primeira questão do método manual:', JSON.stringify(questions[0], null, 2));
          }
          setProgress({ stage: `${questions.length} questão(ões) encontrada(s)!`, percentage: 60 });
        } catch (error) {
          console.error('❌ Erro no método manual de extração:', error);
          console.error('Stack trace:', error.stack);
          throw new Error(`Erro ao extrair questões do arquivo: ${error.message || 'Erro desconhecido'}`);
        }
      }

      if (questions.length === 0) {
        toast.warning('Nenhuma questão foi encontrada no arquivo. Tente adicionar questões manualmente.');
        setLoading(false);
        return;
      }

      // Aplicar gabarito se fornecido
      if (answerKeyFile) {
        try {
          setProgress({ stage: 'Processando arquivo de gabarito...', percentage: 65 });
          const answerKey = await extractAnswerKeyFromFile(answerKeyFile);
          questions = applyAnswerKey(questions, answerKey);
          setProgress({ stage: 'Gabarito aplicado às questões!', percentage: 70 });
          console.log('Gabarito aplicado às questões');
        } catch (error) {
          console.warn('Erro ao processar gabarito:', error);
          toast.warning('Aviso: Não foi possível processar o arquivo de gabarito. As questões serão importadas sem respostas ou com identificação automática.');
        }
      }

      // Identificar respostas automaticamente para questões sem resposta
      const questionsWithoutAnswers = questions.filter(q => !q.correctAnswer);
      if (questionsWithoutAnswers.length > 0) {
        try {
          console.log(`Identificando respostas automaticamente para ${questionsWithoutAnswers.length} questão(ões)...`);
          const questionsWithAIAnswers = await identifyAnswersWithAI(questionsWithoutAnswers);
          
          // Atualizar questões originais com respostas identificadas
          if (questionsWithAIAnswers && Array.isArray(questionsWithAIAnswers)) {
            questions = questions.map(q => {
              const aiQuestion = questionsWithAIAnswers.find(aq => 
                aq && aq.text === q.text && aq.options && q.options && 
                JSON.stringify(aq.options) === JSON.stringify(q.options)
              );
              return aiQuestion && aiQuestion.correctAnswer ? aiQuestion : q;
            });
          }
        } catch (error) {
          console.warn('Erro ao identificar respostas com IA, continuando sem respostas:', error);
          // Continua mesmo se a IA falhar
        }
      }

      console.log(`📊 Total de questões antes da validação: ${questions.length}`);
      if (questions.length > 0) {
        console.log('📋 Primeira questão exemplo:', JSON.stringify(questions[0], null, 2));
      }

      // Normalizar questões primeiro (garantir que todos os campos estejam corretos)
      const normalizedQuestions = questions.map((q, idx) => {
        // Garantir que options sempre seja um array
        if (!q.options) {
          q.options = [];
        } else if (!Array.isArray(q.options)) {
          console.warn(`Questão ${idx + 1}: 'options' não é array, convertendo...`, q.options);
          q.options = [];
        } else {
          // Filtrar alternativas vazias ou inválidas
          q.options = q.options.filter(opt => 
            opt !== null && 
            opt !== undefined && 
            typeof opt === 'string' && 
            opt.trim().length > 0
          );
        }

        // Garantir que text seja string válida
        if (!q.text || typeof q.text !== 'string') {
          q.text = '';
        } else {
          q.text = q.text.trim();
        }

        return q;
      });

      // Filtrar apenas questões com texto válido (options pode estar vazio)
      const validQuestions = normalizedQuestions.filter((q, idx) => {
        // Verificar se a questão existe
        if (!q) {
          console.warn(`Questão ${idx + 1}: Objeto vazio ou undefined`);
          return false;
        }

        // Validar texto (obrigatório)
        if (!q.text || q.text.length === 0) {
          console.warn(`Questão ${idx + 1}: Sem texto válido`, {
            text: q.text,
            textType: typeof q.text,
            textLength: q.text ? q.text.length : 0
          });
          return false;
        }

        // Aceitar questões mesmo sem alternativas
        console.log(`✅ Questão ${idx + 1} válida:`, {
          textLength: q.text.length,
          optionsCount: q.options ? q.options.length : 0,
          hasCorrectAnswer: !!q.correctAnswer
        });

        return true;
      });

      console.log(`📊 Questões válidas após filtro: ${validQuestions.length} de ${questions.length}`);

      if (validQuestions.length === 0) {
        console.error('❌ Nenhuma questão válida encontrada. Detalhes:', {
          totalQuestions: questions.length,
          sampleQuestion: questions[0],
          allQuestions: questions
        });
        toast.error(`Nenhuma questão válida foi encontrada após processamento. Total processado: ${questions.length}. Verifique o console (F12) para mais detalhes.`);
        setLoading(false);
        return;
      }

      const questionsWithAnswers = validQuestions.filter(q => q.correctAnswer).length;
      const totalQuestions = validQuestions.length;

      setProgress({ stage: 'Salvando questões no banco de dados...', percentage: 95 });
      console.log(`Enviando ${totalQuestions} questão(ões) válida(s) para o banco de dados...`);
      
      try {
        console.log(`📤 Enviando ${totalQuestions} questão(ões) para o App.jsx...`);
        await onQuestionsExtracted(validQuestions);
        setProgress({ stage: 'Concluído!', percentage: 100 });
        toast.success(`${totalQuestions} questão(ões) importada(s) com sucesso! ${questionsWithAnswers > 0 ? `${questionsWithAnswers} com resposta identificada.` : 'Tente importar um gabarito ou as respostas serão identificadas automaticamente.'}`);
        onClose();
      } catch (error) {
        console.error('❌ Erro ao chamar onQuestionsExtracted:', error);
        console.error('Stack trace:', error.stack);
        console.error('Questões que causaram erro:', validQuestions);
        throw error; // Re-throw para ser capturado no catch externo
      }
    } catch (error) {
      console.error('Erro ao processar arquivo:', error);
      toast.error(`Erro ao processar o arquivo: ${error.message || 'Erro desconhecido'}. Verifique o arquivo e tente novamente.`);
    } finally {
      setLoading(false);
    }
  };

  const getFileType = () => {
    if (!file) return '';
    const isPDF = file.type === 'application/pdf';
    const isDOCX = file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                   file.name.toLowerCase().endsWith('.docx');
    const isImage = file.type === 'image/jpeg' || 
                   file.type === 'image/jpg' ||
                   file.name.toLowerCase().endsWith('.jpg') ||
                   file.name.toLowerCase().endsWith('.jpeg');
    return isPDF ? 'PDF' : isDOCX ? 'DOCX' : isImage ? 'JPG' : '';
  };

  return (
    <div className="pdf-uploader">
      <h2>Importar Questões de PDF ou DOCX</h2>
      
      <div className="upload-info">
        <p>⚠️ O sistema tentará identificar automaticamente as questões no arquivo.</p>
        <p>Formatos suportados: PDF, DOCX (Word) e JPG (imagens)</p>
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
        <label className="file-section-label">Arquivo com Questões *</label>
        <input
          type="file"
          accept=".pdf,.docx,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/jpg"
          onChange={handleFileChange}
          id="file-upload"
        />
        <label htmlFor="file-upload" className="file-label">
          {file ? (
            <>
              {file.type === 'application/pdf' ? '📄' : file.type.startsWith('image/') ? '🖼️' : '📝'} {file.name}
              <span className="file-type-badge">{getFileType()}</span>
            </>
          ) : (
            '📎 Escolher arquivo (PDF, DOCX ou JPG)'
          )}
        </label>
      </div>

      <div className="file-input-wrapper" style={{ marginTop: '1.5rem' }}>
        <label className="file-section-label">
          Arquivo de Gabarito (Opcional)
          <span style={{ fontSize: '0.85rem', fontWeight: 'normal', color: '#6b7280', marginLeft: '0.5rem' }}>
            Se não fornecer, o sistema tentará identificar as respostas automaticamente
          </span>
        </label>
        <input
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={handleAnswerKeyFileChange}
          id="answer-key-upload"
        />
        <label htmlFor="answer-key-upload" className="file-label">
          {answerKeyFile ? (
            <>
              {answerKeyFile.type === 'application/pdf' ? '📄' : '📝'} {answerKeyFile.name}
              <span className="file-type-badge">{answerKeyFile.type === 'application/pdf' ? 'PDF' : 'DOCX'}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAnswerKeyFile(null);
                  document.getElementById('answer-key-upload').value = '';
                }}
                style={{ marginLeft: '0.5rem', padding: '0.25rem 0.5rem', fontSize: '0.75rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
              >
                ✕ Remover
              </button>
            </>
          ) : (
            '📋 Escolher arquivo de gabarito (PDF ou DOCX)'
          )}
        </label>
      </div>

      {/* Barra de progresso */}
      {(loading || transcribing || identifyingAnswers) && (
        <div className="progress-container" style={{ marginTop: '1.5rem', marginBottom: '1rem' }}>
          <div className="progress-bar-wrapper">
            <div 
              className="progress-bar" 
              style={{ 
                width: `${progress.percentage}%`,
                height: '24px',
                background: 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)',
                borderRadius: '12px',
                transition: 'width 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontSize: '0.85rem',
                fontWeight: '600',
                boxShadow: '0 2px 8px rgba(102, 126, 234, 0.3)',
              }}
            >
              {progress.percentage < 100 ? `${progress.percentage}%` : '✓'}
            </div>
          </div>
          <div className="progress-text" style={{ 
            marginTop: '0.5rem', 
            textAlign: 'center', 
            color: '#4b5563',
            fontSize: '0.9rem',
            fontWeight: '500'
          }}>
            {progress.stage}
          </div>
        </div>
      )}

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
          disabled={loading || transcribing || identifyingAnswers || !file}
        >
          {transcribing
            ? 'Transcrevendo...'
            : identifyingAnswers 
              ? 'Identificando respostas...' 
              : loading 
                ? 'Processando...' 
                : 'Importar Questões'}
        </button>
      </div>
    </div>
  );
}

export default PDFUploader;

