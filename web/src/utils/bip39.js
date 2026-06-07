import { BIP39_WORDS } from './bip39Words';

/**
 * Converte uma frase mnemônica BIP39 em uma string de bits.
 */
function mnemonicToBits(words) {
  let bits = '';
  for (const word of words) {
    const idx = BIP39_WORDS.indexOf(word);
    if (idx === -1) {
      return null;
    }
    bits += idx.toString(2).padStart(11, '0');
  }
  return bits;
}

/**
 * Valida de forma assíncrona se uma frase mnemônica BIP39 é válida usando a Web Crypto API.
 */
export async function validateMnemonic(mnemonic) {
  const words = mnemonic.trim().split(/\s+/);
  if (![12, 15, 18, 21, 24].includes(words.length)) {
    return { isValid: false, error: 'A frase deve ter exatamente 12, 15, 18, 21 ou 24 palavras.' };
  }

  // Verificar se todas as palavras pertencem ao dicionário
  for (const word of words) {
    if (BIP39_WORDS.indexOf(word) === -1) {
      return { isValid: false, error: `A palavra "${word}" não faz parte do dicionário oficial BIP39.` };
    }
  }

  const bits = mnemonicToBits(words);
  if (!bits) return { isValid: false, error: 'Erro ao decodificar bits das palavras.' };

  const divider = Math.floor(bits.length / 33) * 32;
  const entropyBits = bits.slice(0, divider);
  const checksumBits = bits.slice(divider);

  // Converter bits de entropia em bytes
  const entropyBytes = new Uint8Array(divider / 8);
  for (let i = 0; i < entropyBytes.length; i++) {
    entropyBytes[i] = parseInt(entropyBits.slice(i * 8, (i + 1) * 8), 2);
  }

  // Calcular SHA-256 da entropia
  try {
    const hashBuffer = await crypto.subtle.digest('SHA-256', entropyBytes);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashBits = hashArray.map(b => b.toString(2).padStart(8, '0')).join('');

    const checksumLength = bits.length - divider;
    const calculatedChecksum = hashBits.slice(0, checksumLength);

    if (checksumBits === calculatedChecksum) {
      return { isValid: true };
    } else {
      return { isValid: false, error: 'Checksum inválido. As palavras podem estar fora de ordem ou incorretas.' };
    }
  } catch (err) {
    return { isValid: false, error: 'Falha criptográfica no navegador.' };
  }
}

/**
 * Gera uma nova frase mnemônica BIP39 aleatória.
 * wordCount: 12 ou 24
 */
export async function generateMnemonic(wordCount = 12) {
  if (![12, 24].includes(wordCount)) {
    wordCount = 12;
  }

  const entropySize = wordCount === 12 ? 16 : 32; // 128 ou 256 bits
  const entropyBytes = new Uint8Array(entropySize);
  crypto.getRandomValues(entropyBytes);

  // Converter bytes de entropia para bits
  let bits = '';
  for (let i = 0; i < entropyBytes.length; i++) {
    bits += entropyBytes[i].toString(2).padStart(8, '0');
  }

  // Calcular SHA-256
  const hashBuffer = await crypto.subtle.digest('SHA-256', entropyBytes);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashBits = hashArray.map(b => b.toString(2).padStart(8, '0')).join('');

  // Adicionar bits de checksum
  const checksumLength = entropySize / 4;
  bits += hashBits.slice(0, checksumLength);

  // Mapear em palavras (11 bits por palavra)
  const words = [];
  for (let i = 0; i < bits.length; i += 11) {
    const chunk = bits.slice(i, i + 11);
    const idx = parseInt(chunk, 2);
    words.push(BIP39_WORDS[idx]);
  }

  return words.join(' ');
}

/**
 * Recupera qual palavra do dicionário BIP39 preenche a lacuna "?" na frase.
 * Ex: "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon ?"
 */
export async function recoverMissingWord(mnemonicWithQuest) {
  const cleanMnemonic = mnemonicWithQuest.trim();
  const words = cleanMnemonic.split(/\s+/);
  
  // Achar o índice da palavra perdida (?)
  const missingIndex = words.findIndex(w => w === '?' || w === '...' || w === '');
  if (missingIndex === -1) {
    return { success: false, error: 'Nenhuma lacuna "?" encontrada na frase.' };
  }

  if (![12, 15, 18, 21, 24].includes(words.length)) {
    return { success: false, error: 'A frase deve conter 12, 15, 18, 21 ou 24 palavras no total (incluindo o "?").' };
  }

  const candidates = [];
  
  // Testar todas as 2048 palavras do dicionário BIP39
  // Usamos um loop convencional. Como o validateMnemonic é assíncrono, faremos em lotes
  const BATCH_SIZE = 100;
  for (let i = 0; i < BIP39_WORDS.length; i += BATCH_SIZE) {
    const promises = [];
    const batchWords = BIP39_WORDS.slice(i, i + BATCH_SIZE);

    for (const cand of batchWords) {
      const testWords = [...words];
      testWords[missingIndex] = cand;
      const testPhrase = testWords.join(' ');

      // Executa validação em paralelo
      const p = validateMnemonic(testPhrase).then(res => {
        if (res.isValid) {
          candidates.push(cand);
        }
      });
      promises.push(p);
    }

    await Promise.all(promises);
  }

  return { 
    success: true, 
    candidates,
    missingIndex: missingIndex + 1 
  };
}
