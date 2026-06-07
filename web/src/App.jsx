import React, { useState, useEffect, useRef } from 'react';
import { 
  Activity, 
  Cpu, 
  Play, 
  Square, 
  Search, 
  Settings, 
  Terminal as TerminalIcon, 
  Key, 
  Layers, 
  CheckCircle, 
  HelpCircle, 
  Wallet,
  Copy,
  Check,
  Download,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Share2,
  Trash2
} from 'lucide-react';
import { validateMnemonic, generateMnemonic, recoverMissingWord } from './utils/bip39';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [ranges, setRanges] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [foundKeys, setFoundKeys] = useState([]);
  const [status, setStatus] = useState({
    status: 'idle',
    cpus: 1,
    rangeNumber: 66,
    modo: 3,
    keysChecked: 0,
    keysPerSec: 0,
    currentKey: '',
    elapsedTime: 0,
    foundKeysCount: 0,
    maxCpus: 4
  });

  // Configurações de alerta e áudio
  const [alertConfig, setAlertConfig] = useState({
    telegramEnabled: false,
    telegramToken: '',
    telegramChatId: '',
    discordEnabled: false,
    discordWebhookUrl: ''
  });
  const [isSavingAlerts, setIsSavingAlerts] = useState(false);
  const [isTestingAlerts, setIsTestingAlerts] = useState(false);
  const [alertStatusMessage, setAlertStatusMessage] = useState(null);
  const [showAlertSettings, setShowAlertSettings] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Estados do cluster e banco de dados
  const [clusterConfig, setClusterConfig] = useState({
    mode: 0,
    masterUrl: '',
    workerName: ''
  });
  const [clusterWorkers, setClusterWorkers] = useState([]);
  const [dbStats, setDbStats] = useState({
    size: 0,
    keys: 0,
    db: '',
    active: false
  });
  const [speedHistory, setSpeedHistory] = useState([]);
  const [sliceRangeId, setSliceRangeId] = useState(66);
  const [sliceCount, setSliceCount] = useState(4);
  const [calculatedSlices, setCalculatedSlices] = useState([]);
  const [newWalletAddress, setNewWalletAddress] = useState('');

  const soundEnabledRef = useRef(true);
  const isInitialLoadRef = useRef(true);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Configuração do formulário de busca
  const [formCpus, setFormCpus] = useState(2);
  const [formRange, setFormRange] = useState(66);
  const [formMode, setFormMode] = useState(3); // 1: Inicio, 2: Sequencial, 3: Random
  const [formStartPercent, setFormStartPercent] = useState(0);
  const [formUseDb, setFormUseDb] = useState(2); // 1: Com DB, 2: Sem DB
  const [formNumRecsRandom, setFormNumRecsRandom] = useState(10000);
  const [formUseGPU, setFormUseGPU] = useState(false);
  const [formGPUBlocks, setFormGPUBlocks] = useState(4096);
  const [formGPUBlockSize, setFormGPUBlockSize] = useState(256);
  const [formGPUStreams, setFormGPUStreams] = useState(8);
  const [showGPUAdvanced, setShowGPUAdvanced] = useState(false);

  // Estados de controle
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);
  const [rangeSearch, setRangeSearch] = useState('');
  const [logs, setLogs] = useState(['[SISTEMA] Painel iniciado. Aguardando comando...']);

  // BIP39 Tools States
  const [bip39Mode, setBip39Mode] = useState('generator'); // 'generator', 'validator', 'recovery'
  const [genWordCount, setGenWordCount] = useState(12);
  const [generatedSeed, setGeneratedSeed] = useState('');
  const [validationSeed, setValidationSeed] = useState('');
  const [validationResult, setValidationResult] = useState(null); // { isValid: boolean, error?: string }
  const [recoverySeed, setRecoverySeed] = useState('');
  const [recoveryResult, setRecoveryResult] = useState(null); // { success: boolean, candidates: string[], missingIndex?: number }
  const [isRecovering, setIsRecovering] = useState(false);

  // Refs
  const consoleRef = useRef(null);
  const eventSourceRef = useRef(null);
  const lastStatusRef = useRef('idle');

  // URL base da API (em dev, usa localhost:8080, em prod, usa a mesma origem)
  const API_BASE = window.location.hostname === 'localhost' ? 'http://localhost:8080' : '';

  // Efeito sonoro retro do puzzle
  const playSuccessSound = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      
      const osc1 = audioCtx.createOscillator();
      const gain1 = audioCtx.createGain();
      osc1.connect(gain1);
      gain1.connect(audioCtx.destination);
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      gain1.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
      
      const osc2 = audioCtx.createOscillator();
      const gain2 = audioCtx.createGain();
      osc2.connect(gain2);
      gain2.connect(audioCtx.destination);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880, audioCtx.currentTime + 0.08); // A5
      gain2.gain.setValueAtTime(0, audioCtx.currentTime);
      gain2.gain.setValueAtTime(0.1, audioCtx.currentTime + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      
      osc1.start(audioCtx.currentTime);
      osc1.stop(audioCtx.currentTime + 0.1);
      osc2.start(audioCtx.currentTime + 0.08);
      osc2.stop(audioCtx.currentTime + 0.3);
    } catch (e) {
      console.error('Falha ao reproduzir áudio:', e);
    }
  };

  const fetchAlertConfig = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/alerts`);
      const data = await res.json();
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        setAlertConfig(data);
      }
    } catch (err) {
      console.error('Erro ao buscar configs de alerta:', err);
    }
  };

  const saveAlertConfig = async (e) => {
    if (e) e.preventDefault();
    setIsSavingAlerts(true);
    setAlertStatusMessage(null);
    try {
      const res = await fetch(`${API_BASE}/api/alerts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(alertConfig)
      });
      const data = await res.json();
      if (data.success) {
        setAlertStatusMessage({ type: 'success', text: 'Configurações de alerta salvas com sucesso!' });
        setTimeout(() => setAlertStatusMessage(null), 5000);
      } else {
        setAlertStatusMessage({ type: 'error', text: `Erro: ${data.error}` });
      }
    } catch (err) {
      setAlertStatusMessage({ type: 'error', text: 'Erro de rede ao salvar configurações.' });
    } finally {
      setIsSavingAlerts(false);
    }
  };

  const testAlertConfig = async () => {
    setIsTestingAlerts(true);
    setAlertStatusMessage(null);
    try {
      const res = await fetch(`${API_BASE}/api/alerts/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(alertConfig)
      });
      const data = await res.json();
      if (data.success) {
        setAlertStatusMessage({ type: 'success', text: 'Alerta de teste enviado! Verifique o seu celular.' });
        setTimeout(() => setAlertStatusMessage(null), 5000);
      } else {
        setAlertStatusMessage({ type: 'error', text: `Erro no teste: ${data.error}` });
      }
    } catch (err) {
      setAlertStatusMessage({ type: 'error', text: 'Erro ao enviar alerta de teste.' });
    } finally {
      setIsTestingAlerts(false);
    }
  };

  const startQuickAutoSearch = async () => {
    setIsSubmitting(true);
    try {
      const firstUnsolvedRange = ranges.find(r => r.status === 0);
      const targetRangeId = firstUnsolvedRange ? firstUnsolvedRange.id : 66;
      const useGPU = status.gpuAvailable;
      
      const body = {
        cpus: status.maxCpus ? Math.max(1, status.maxCpus - 1) : 2,
        rangeNumber: targetRangeId,
        mode: 3,
        startPercent: 0,
        useDb: 2,
        numRecsRandom: 10000,
        useGPU: useGPU,
        gpuBlocks: 4096,
        gpuBlockSize: 256,
        gpuStreams: 8
      };
      
      setFormRange(targetRangeId);
      setFormMode(3);
      setFormUseGPU(useGPU);
      
      setLogs(prev => [
        ...prev,
        `[SISTEMA] Iniciando AUTO-BUSCA RÁPIDA 🚀... Alvo: Carteira ${targetRangeId} | Hardware: ${useGPU ? 'GPU CUDA' : 'CPU'}`
      ].slice(-50));
      
      const res = await fetch(`${API_BASE}/api/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!data.success) {
        setLogs(prev => [...prev, `[ERRO] ${data.error}`].slice(-50));
      }
    } catch (err) {
      console.error('Erro na auto-busca:', err);
      setLogs(prev => [...prev, `[ERRO] Falha ao disparar busca automática.`].slice(-50));
    } finally {
      setIsSubmitting(false);
    }
  };

  const fetchClusterWorkers = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/cluster/workers`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setClusterWorkers(data);
      } else {
        setClusterWorkers([]);
      }
    } catch (err) {
      console.error('Erro ao buscar workers do cluster:', err);
    }
  };

  const fetchClusterConfig = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/cluster/config`);
      const data = await res.json();
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        setClusterConfig(data);
      }
    } catch (err) {
      console.error('Erro ao buscar config de cluster:', err);
    }
  };

  const saveClusterConfig = async (e) => {
    if (e) e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/cluster/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clusterConfig)
      });
      const data = await res.json();
      if (data.success) {
        setLogs(prev => [...prev, '[SISTEMA] Configurações de Cluster salvas com sucesso!'].slice(-50));
      }
    } catch (err) {
      console.error('Erro ao salvar config do cluster:', err);
    }
  };

  const fetchDbStats = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/database/stats`);
      const data = await res.json();
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        setDbStats(data);
      }
    } catch (err) {
      console.error('Erro ao carregar status da DB:', err);
    }
  };

  const compactDb = async () => {
    try {
      await fetch(`${API_BASE}/api/database/compact`, { method: 'POST' });
      setLogs(prev => [...prev, '[SISTEMA] Otimização da Base de Dados iniciada em background.'].slice(-50));
      setTimeout(fetchDbStats, 2000);
    } catch (err) {
      console.error(err);
    }
  };

  const clearDb = async () => {
    if (!confirm("Aviso: Isso apagará todas as chaves testadas no modo aleatório para a carteira ativa. Deseja prosseguir?")) {
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/database/clear`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setLogs(prev => [...prev, '[SISTEMA] Base de dados limpa com sucesso.'].slice(-50));
        fetchDbStats();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddWallet = async (e) => {
    e.preventDefault();
    if (!newWalletAddress.trim()) return;
    try {
      const res = await fetch(`${API_BASE}/api/wallets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: newWalletAddress.trim() })
      });
      const data = await res.json();
      if (data.success) {
        setNewWalletAddress('');
        fetchData();
        setLogs(prev => [...prev, `[SISTEMA] Nova carteira alvo adicionada: ${newWalletAddress}`].slice(-50));
      } else {
        alert(`Erro: ${data.error}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteWallet = async (address) => {
    if (!confirm(`Deseja remover o endereço ${address} da lista de alvos?`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/wallets`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address })
      });
      const data = await res.json();
      if (data.success) {
        fetchData();
        setLogs(prev => [...prev, `[SISTEMA] Carteira removida: ${address}`].slice(-50));
      } else {
        alert(`Erro: ${data.error}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const calculateSlices = () => {
    const selectedRange = ranges.find(r => r.id === parseInt(sliceRangeId));
    if (!selectedRange) return;
    
    const minHex = selectedRange.min.replace('0x', '');
    const maxHex = selectedRange.max.replace('0x', '');
    
    const minVal = BigInt(`0x${minHex}`);
    const maxVal = BigInt(`0x${maxHex}`);
    
    const totalWidth = maxVal - minVal;
    const count = BigInt(sliceCount);
    if (count <= 0n) return;
    
    const step = totalWidth / count;
    const slices = [];
    
    for (let i = 0n; i < count; i++) {
      const startVal = minVal + i * step;
      const endVal = (i === count - 1n) ? maxVal : (minVal + (i + 1n) * step - 1n);
      
      const startPercent = (Number(i) / Number(sliceCount)) * 100;
      const endPercent = (Number(i + 1n) / Number(sliceCount)) * 100;
      
      slices.push({
        index: Number(i) + 1,
        startHex: '0x' + startVal.toString(16).padStart(64, '0'),
        endHex: '0x' + endVal.toString(16).padStart(64, '0'),
        startPercent: startPercent.toFixed(2),
        endPercent: endPercent.toFixed(2)
      });
    }
    
    setCalculatedSlices(slices);
  };

  const renderSpeedChart = () => {
    if (speedHistory.length === 0) {
      return (
        <div style={{ height: '80px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
          Aguardando dados de velocidade...
        </div>
      );
    }
    
    const maxSpeed = Math.max(...speedHistory, 100);
    const height = 80;
    const width = 300;
    const padding = 5;
    
    const points = speedHistory.map((speed, idx) => {
      const x = (idx / (Math.max(1, speedHistory.length - 1))) * (width - 2 * padding) + padding;
      const y = height - ((speed / maxSpeed) * (height - 2 * padding)) - padding;
      return `${x},${y}`;
    }).join(' ');
    
    const areaPoints = `${padding},${height} ` + points + ` ${width - padding},${height}`;
    
    return (
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: '80px', display: 'block', overflow: 'visible' }}>
        <defs>
          <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand-color)" stopOpacity="0.3" />
            <stop offset="100%" stopColor="var(--brand-color)" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <polygon points={areaPoints} fill="url(#chartGrad)" />
        <polyline
          fill="none"
          stroke="var(--brand-color)"
          strokeWidth="2"
          points={points}
          style={{ filter: 'drop-shadow(0px 0px 4px var(--brand-color))' }}
        />
        <line x1={padding} y1={height/2} x2={width - padding} y2={height/2} stroke="var(--border-subtle)" strokeDasharray="3,3" />
      </svg>
    );
  };

  // Carregar dados iniciais
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchFoundKeys, 10000); // atualiza chaves encontradas a cada 10s
    return () => clearInterval(interval);
  }, []);

  // Controlar o Stream SSE
  useEffect(() => {
    // Conectar SSE para dados em tempo real
    const connectSSE = () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }

      const es = new EventSource(`${API_BASE}/api/stream`);
      eventSourceRef.current = es;

      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          setStatus(prev => {
            if (!isInitialLoadRef.current && data.foundKeysCount > prev.foundKeysCount) {
              if (soundEnabledRef.current) {
                playSuccessSound();
              }
            }
            isInitialLoadRef.current = false;
            return data;
          });

          setSpeedHistory(prev => {
            const newHistory = [...prev, data.keysPerSec || 0].slice(-30);
            return newHistory;
          });

          if (data.dbKeysCount !== undefined) {
            setDbStats(prev => ({
              ...prev,
              keys: data.dbKeysCount,
              size: data.dbSize || 0
            }));
          }

          if (data.status === 'running') {
            // Se mudou de idle -> running
            if (lastStatusRef.current !== 'running') {
              setLogs(prev => [
                ...prev,
                `[SISTEMA] Busca INICIADA! Range: ${data.rangeNumber} | CPUs: ${data.cpus} | Modo: ${getModeName(data.modo)}`
              ].slice(-50));
            }

            // Gerar log periódico (a cada 2 segundos aproximadamente para não floodar)
            if (Math.random() > 0.6) {
              setLogs(prev => [
                ...prev,
                `[BUSCA] Velocidade: ${formatNumber(Math.floor(data.keysPerSec))} ch/s | Chaves testadas: ${formatNumber(Math.floor(data.keysChecked))} | Chave: ${data.currentKey.substring(0, 16)}...`
              ].slice(-50));
            }
          } else {
            // Se mudou de running -> idle
            if (lastStatusRef.current === 'running') {
              setLogs(prev => [
                ...prev,
                `[SISTEMA] Busca INTERROMPIDA!`
              ].slice(-50));
              fetchFoundKeys(); // atualiza se alguma foi encontrada
            }
          }
          lastStatusRef.current = data.status;
        } catch (err) {
          console.error('Erro ao ler stream SSE:', err);
        }
      };

      es.onerror = () => {
        console.error('Conexão SSE perdida. Reconectando...');
        es.close();
        setTimeout(connectSSE, 2000);
      };
    };

    connectSSE();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  // Scrollar terminal automaticamente sem afetar o scroll da janela principal
  useEffect(() => {
    if (consoleRef.current) {
      consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
    }
  }, [logs]);

  // Efeito para buscar workers do cluster periodicamente
  useEffect(() => {
    let interval;
    if (activeTab === 'cluster' && clusterConfig.mode === 1) {
      fetchClusterWorkers();
      interval = setInterval(fetchClusterWorkers, 3000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [activeTab, clusterConfig.mode]);

  const fetchData = async () => {
    try {
      const [rangesRes, walletsRes, statusRes] = await Promise.all([
        fetch(`${API_BASE}/api/ranges`),
        fetch(`${API_BASE}/api/wallets`),
        fetch(`${API_BASE}/api/status`)
      ]);

      const rangesData = await rangesRes.json();
      const walletsData = await walletsRes.json();
      const statusData = await statusRes.json();

      if (Array.isArray(rangesData)) {
        setRanges(rangesData);
      }
      if (Array.isArray(walletsData)) {
        setWallets(walletsData);
      }
      if (statusData && typeof statusData === 'object' && !Array.isArray(statusData)) {
        setStatus(statusData);

        // Preencher formulário com dados padrões
        setFormCpus(statusData.cpus || Math.max(1, Math.floor(statusData.maxCpus / 2)));
        setFormRange(statusData.rangeNumber || 66);
        setFormMode(statusData.modo === 31 ? 3 : (statusData.modo || 3));
        setFormUseGPU(statusData.useGPU || false);
      }

      fetchFoundKeys();
      fetchDbStats();
      fetchClusterConfig();
    } catch (err) {
      console.error('Erro ao buscar dados da API:', err);
      setLogs(prev => [...prev, '[ERRO] Falha ao conectar ao servidor btcgo.'].slice(-50));
    }
    // Carregar configurações de alerta
    fetchAlertConfig();
  };

  const fetchFoundKeys = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/results`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setFoundKeys(data);
      } else {
        console.error('API /api/results não retornou um array:', data);
        setFoundKeys([]);
      }
    } catch (err) {
      console.error('Erro ao carregar chaves encontradas:', err);
    }
  };

  const clearFoundKeys = async () => {
    if (!confirm('Deseja realmente limpar todo o histórico de chaves encontradas? Isso excluirá o arquivo chaves_encontradas.txt.')) {
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/results/clear`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        setFoundKeys([]);
        setLogs(prev => [...prev, '[SISTEMA] Histórico de chaves encontradas limpo com sucesso.'].slice(-50));
      }
    } catch (err) {
      console.error('Erro ao limpar chaves encontradas:', err);
    }
  };

  const startSearch = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cpus: parseInt(formCpus),
          rangeNumber: parseInt(formRange),
          mode: parseInt(formMode),
          startPercent: parseFloat(formStartPercent),
          useDb: parseInt(formUseDb),
          numRecsRandom: parseInt(formNumRecsRandom),
          useGPU: formUseGPU,
          gpuBlocks: parseInt(formGPUBlocks),
          gpuBlockSize: parseInt(formGPUBlockSize),
          gpuStreams: parseInt(formGPUStreams)
        })
      });
      const data = await res.json();
      if (!data.success) {
        setLogs(prev => [...prev, `[ERRO] ${data.error}`].slice(-50));
      }
    } catch (err) {
      console.error('Erro ao iniciar busca:', err);
      setLogs(prev => [...prev, `[ERRO] Falha ao enviar comando de inicialização.`].slice(-50));
    } finally {
      setIsSubmitting(false);
    }
  };

  const stopSearch = async () => {
    setIsSubmitting(true);
    try {
      await fetch(`${API_BASE}/api/stop`, { method: 'POST' });
    } catch (err) {
      console.error('Erro ao parar busca:', err);
      setLogs(prev => [...prev, `[ERRO] Falha ao enviar comando de parada.`].slice(-50));
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Lógica BIP39
  const handleGenerateMnemonic = async () => {
    const seed = await generateMnemonic(genWordCount);
    setGeneratedSeed(seed);
  };

  const handleValidateMnemonic = async () => {
    if (!validationSeed.trim()) {
      setValidationResult({ isValid: false, error: 'Por favor, digite a frase mnemônica.' });
      return;
    }
    const result = await validateMnemonic(validationSeed);
    setValidationResult(result);
  };

  const handleRecoverMissingWord = async () => {
    if (!recoverySeed.trim()) {
      setRecoveryResult({ success: false, error: 'Por favor, digite a frase mnemônica com "?"' });
      return;
    }
    setIsRecovering(true);
    setRecoveryResult(null);
    try {
      const result = await recoverMissingWord(recoverySeed);
      setRecoveryResult(result);
    } catch (err) {
      setRecoveryResult({ success: false, error: 'Erro ao tentar recuperar palavra perdida.' });
    } finally {
      setIsRecovering(false);
    }
  };

  const formatNumber = (num) => {
    if (num === undefined || num === null) return '0';
    return new Intl.NumberFormat('pt-BR').format(num);
  };

  const formatTime = (secs) => {
    if (secs === undefined || secs === null || isNaN(secs)) return '00:00:00';
    const h = Math.floor(secs / 3600).toString().padStart(2, '0');
    const m = Math.floor((secs % 3600) / 60).toString().padStart(2, '0');
    const s = Math.floor(secs % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const getModeName = (m) => {
    if (m === 1) return 'Do Início';
    if (m === 2) return 'Sequencial';
    if (m === 3 || m === 31) return 'Randômico';
    return 'Desconhecido';
  };

  // Filtrar os ranges para a aba de listagem
  const filteredRanges = ranges.filter(r => 
    r.id.toString().includes(rangeSearch) || 
    r.min.toLowerCase().includes(rangeSearch.toLowerCase()) || 
    r.max.toLowerCase().includes(rangeSearch.toLowerCase())
  );

  const activeRangeObj = ranges.find(r => r.id === parseInt(formRange));
  const activeWalletObj = wallets.find(w => w.id === parseInt(formRange));

  return (
    <div className={`app-container ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <button 
          className="sidebar-toggle"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? "Expandir menu" : "Recolher menu"}
        >
          {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>

        <div className="brand-section">
          <div className="brand-logo">
            <Activity size={24} />
          </div>
          {!sidebarCollapsed && (
            <div style={{ animation: 'fadeIn 0.2s ease-out' }}>
              <span className="brand-title">BTC GO</span>
              <span className="brand-version" style={{ marginLeft: '6px' }}>v0.6.1</span>
            </div>
          )}
        </div>

        <ul className="nav-menu">
          <li 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
            title="Dashboard"
          >
            <Activity size={18} />
            {!sidebarCollapsed && <span>Dashboard</span>}
          </li>
          <li 
            className={`nav-item ${activeTab === 'ranges' ? 'active' : ''}`}
            onClick={() => setActiveTab('ranges')}
            title="Faixas (Ranges)"
          >
            <Layers size={18} />
            {!sidebarCollapsed && <span>Faixas (Ranges)</span>}
          </li>
          <li 
            className={`nav-item ${activeTab === 'cluster' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('cluster');
              fetchClusterConfig();
              if (clusterConfig.mode === 1) {
                fetchClusterWorkers();
              }
            }}
            title="Modo Cluster"
          >
            <Share2 size={18} />
            {!sidebarCollapsed && <span>Modo Cluster</span>}
          </li>
          <li 
            className={`nav-item ${activeTab === 'bip39' ? 'active' : ''}`}
            onClick={() => setActiveTab('bip39')}
            title="Ferramentas BIP39"
          >
            <Key size={18} />
            {!sidebarCollapsed && <span>Ferramentas BIP39</span>}
          </li>
        </ul>

        {!sidebarCollapsed && (
          <div className="sidebar-footer" style={{ animation: 'fadeIn 0.2s ease-out' }}>
            <div>Status: <span style={{ color: 'var(--color-success)', fontWeight: 'bold' }}>Online</span></div>
            <div>CPU: {status.maxCpus} Cores</div>
            <div>&copy; 2026 BTC GO</div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <main className="main-content">
        
        {/* Top Header */}
        <header className="page-header">
          <div className="page-title-area">
            <h1>
              {activeTab === 'dashboard' ? 'Painel de Busca' : 
               activeTab === 'ranges' ? 'Gerenciador de Ranges' : 
               activeTab === 'cluster' ? 'Modo Cluster (Multi-Máquina)' :
               'Ferramentas BIP39'}
            </h1>
            <p>
              {activeTab === 'dashboard' 
                ? 'Monitore e controle os workers de busca de chaves privadas em tempo real.' 
                : activeTab === 'ranges'
                ? 'Visualize todas as chaves, limites de busca e o progresso resolvido.'
                : activeTab === 'cluster'
                ? 'Centralize estatísticas de múltiplas máquinas rodando cooperativamente.'
                : 'Gerador, Validador e Recuperador de sementes (seed phrases) rodando localmente.'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button 
              onClick={() => setSoundEnabled(!soundEnabled)}
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '6px',
                padding: '6px 10px',
                color: soundEnabled ? 'var(--brand-color)' : 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '13px'
              }}
              title={soundEnabled ? 'Mudar para Silencioso' : 'Ativar Alerta Sonoro'}
            >
              {soundEnabled ? '🔊 Som Ativo' : '🔇 Mudo'}
            </button>

            <div className={`status-widget ${status.status === 'running' ? 'running' : 'idle'}`}>
              <span className="status-dot"></span>
              <span className="status-text">
                {status.status === 'running' ? 'Buscando' : 'Inativo'}
              </span>
            </div>
          </div>
        </header>

        {activeTab === 'dashboard' ? (
          <>
            {/* Success Alert Banner if found keys exist */}
            {foundKeys.length > 0 && (
              <div className="success-banner">
                <div className="success-banner-icon">
                  <Key size={24} />
                </div>
                <div className="success-banner-content">
                  <h3>Chave Privada Encontrada!</h3>
                  <p>Uma ou mais chaves da lista de carteiras cadastradas foram localizadas com sucesso e salvas.</p>
                </div>
              </div>
            )}

            {/* Dashboard Grid */}
            <div className="dashboard-grid">
              
              {/* Left Column: Stats & Display */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                
                {/* Stats Cards */}
                <div className="stats-grid">
                  <div className="card">
                    <div className="card-header">
                      <span className="card-subtitle">Chaves Verificadas</span>
                      <span className="card-icon"><Cpu size={16} /></span>
                    </div>
                    <div className="card-value">{formatNumber(status.keysChecked)}</div>
                    <div className="card-subtitle">Total acumulado nesta seção</div>
                  </div>

                  <div className="card">
                    <div className="card-header">
                      <span className="card-subtitle">Velocidade Atual</span>
                      <span className="card-icon"><Activity size={16} /></span>
                    </div>
                    <div className="card-value" style={{ color: 'var(--brand-color)' }}>
                      {formatNumber(Math.floor(status.keysPerSec))}
                    </div>
                    <div className="card-subtitle">Chaves por segundo (Média)</div>
                  </div>

                  <div className="card">
                    <div className="card-header">
                      <span className="card-subtitle">Tempo de Execução</span>
                      <span className="card-icon"><HelpCircle size={16} /></span>
                    </div>
                    <div className="card-value">{formatTime(status.elapsedTime)}</div>
                    <div className="card-subtitle">Cronômetro ativo</div>
                  </div>
                </div>

                {/* Gráfico de Desempenho SVG */}
                <div className="card">
                  <div className="card-header">
                    <span className="card-title">
                      <Activity size={16} style={{ marginRight: '6px', color: 'var(--brand-color)' }} />
                      Desempenho da Busca (Speed Chart)
                    </span>
                    <span style={{ fontSize: '13px', color: 'var(--brand-color)', fontWeight: 'bold' }}>
                      {status.keysPerSec ? `${formatNumber(Math.floor(status.keysPerSec))} ch/s` : '0 ch/s'}
                    </span>
                  </div>
                  <div style={{ marginTop: '12px' }}>
                    {renderSpeedChart()}
                  </div>
                </div>

                {/* Glow Display Card */}
                <div className="card glow-display-card">
                  <div className="card-header">
                    <span className="card-title">
                      <Key size={16} style={{ marginRight: '6px' }} />
                      Última Chave Privada Testada (Hex)
                    </span>
                    <span className="results-badge" style={{ textTransform: 'uppercase' }}>
                      Range {status.status === 'running' ? status.rangeNumber : formRange}
                    </span>
                  </div>
                  <div className="key-display">
                    {status.currentKey || '0000000000000000000000000000000000000000000000000000000000000000'}
                  </div>
                  
                  {/* Progress bar container */}
                  <div style={{ marginTop: '16px', padding: '0 4px' }}>
                    <div style={{ display: 'flex', justifycontent: 'space-between', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                      <span>Progresso da Busca no Range</span>
                      <span style={{ color: 'var(--brand-color)', fontWeight: 'bold' }}>{status.progress !== undefined ? status.progress.toFixed(6) : '0.000000'}%</span>
                    </div>
                    <div style={{ width: '100%', height: '8px', background: 'var(--bg-primary)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
                      <div 
                        style={{ 
                          width: `${Math.min(100, Math.max(0, status.progress || 0))}%`, 
                          height: '100%', 
                          background: 'linear-gradient(90deg, var(--brand-color) 0%, #B5179E 100%)', 
                          boxShadow: '0 0 8px var(--brand-color)',
                          transition: 'width 0.5s ease-out' 
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Console Logs Card */}
                <div className="card console-card">
                  <div className="card-header">
                    <span className="card-title">
                      <TerminalIcon size={16} style={{ marginRight: '6px' }} />
                      Console de Atividades
                    </span>
                    <button 
                      onClick={() => setLogs(['[SISTEMA] Console limpo.'])} 
                      style={{ 
                        background: 'transparent', 
                        border: 'none', 
                        color: 'var(--text-muted)', 
                        fontSize: '12px', 
                        cursor: 'pointer' 
                      }}
                    >
                      Limpar
                    </button>
                  </div>
                  <div className="console-terminal" ref={consoleRef}>
                    {logs.map((log, index) => {
                      let type = 'info';
                      if (log.includes('[ERRO]')) type = 'error';
                      if (log.includes('[SISTEMA]')) type = 'warning';
                      if (log.includes('INICIADA')) type = 'success';
                      return (
                        <div key={index} className={`console-line ${type}`}>
                          {log}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Alert Configurations Card */}
                <div className="card" style={{ marginTop: '16px' }}>
                  <div 
                    className="card-header" 
                    style={{ cursor: 'pointer' }}
                    onClick={() => setShowAlertSettings(!showAlertSettings)}
                  >
                    <span className="card-title">
                      <Settings size={16} style={{ marginRight: '6px' }} />
                      Alertas no Celular (Telegram & Discord)
                    </span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
                      {showAlertSettings ? '▲ recolher' : '▼ expandir'}
                    </span>
                  </div>
                  
                  {showAlertSettings && (
                    <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px', borderTop: '1px solid var(--border-subtle)', animation: 'slideDown var(--transition-fast)' }}>
                      {alertStatusMessage && (
                        <div style={{
                          padding: '10px 12px',
                          borderRadius: '6px',
                          fontSize: '13px',
                          background: alertStatusMessage.type === 'success' ? 'var(--color-success-soft)' : 'var(--color-error-soft)',
                          border: alertStatusMessage.type === 'success' ? '1px solid var(--color-success)' : '1px solid var(--color-error)',
                          color: alertStatusMessage.type === 'success' ? 'var(--color-success)' : 'var(--color-error)'
                        }}>
                          {alertStatusMessage.text}
                        </div>
                      )}
                      
                      {/* Telegram Settings */}
                      <div style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <span style={{ fontWeight: '600', fontSize: '14px' }}>📢 Telegram Bot Alert</span>
                          <label className="switch" style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
                            <input 
                              type="checkbox" 
                              checked={alertConfig.telegramEnabled}
                              onChange={(e) => setAlertConfig({ ...alertConfig, telegramEnabled: e.target.checked })}
                              style={{ marginRight: '6px' }}
                            />
                            <span style={{ fontSize: '13px' }}>Habilitar</span>
                          </label>
                        </div>
                        {alertConfig.telegramEnabled && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '10px', paddingLeft: '8px' }}>
                            <div className="form-group">
                              <label className="form-label" style={{ fontSize: '12px' }}>Telegram Bot Token</label>
                              <input 
                                type="text" 
                                className="form-input" 
                                placeholder="Insira o Token do Bot (ex: 123456:ABC-DEF...)"
                                value={alertConfig.telegramToken}
                                onChange={(e) => setAlertConfig({ ...alertConfig, telegramToken: e.target.value })}
                                style={{ padding: '8px 12px', fontSize: '13px' }}
                              />
                            </div>
                            <div className="form-group">
                              <label className="form-label" style={{ fontSize: '12px' }}>Telegram Chat ID</label>
                              <input 
                                type="text" 
                                className="form-input" 
                                placeholder="Insira o seu Chat ID (ex: 987654321)"
                                value={alertConfig.telegramChatId}
                                onChange={(e) => setAlertConfig({ ...alertConfig, telegramChatId: e.target.value })}
                                style={{ padding: '8px 12px', fontSize: '13px' }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {/* Discord Settings */}
                      <div style={{ paddingBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <span style={{ fontWeight: '600', fontSize: '14px' }}>💬 Discord Webhook Alert</span>
                          <label className="switch" style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
                            <input 
                              type="checkbox" 
                              checked={alertConfig.discordEnabled}
                              onChange={(e) => setAlertConfig({ ...alertConfig, discordEnabled: e.target.checked })}
                              style={{ marginRight: '6px' }}
                            />
                            <span style={{ fontSize: '13px' }}>Habilitar</span>
                          </label>
                        </div>
                        {alertConfig.discordEnabled && (
                          <div style={{ marginTop: '10px', paddingLeft: '8px' }}>
                            <div className="form-group">
                              <label className="form-label" style={{ fontSize: '12px' }}>Discord Webhook URL</label>
                              <input 
                                type="text" 
                                className="form-input" 
                                placeholder="https://discord.com/api/webhooks/..."
                                value={alertConfig.discordWebhookUrl}
                                onChange={(e) => setAlertConfig({ ...alertConfig, discordWebhookUrl: e.target.value })}
                                style={{ padding: '8px 12px', fontSize: '13px' }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {/* Actions */}
                      <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
                        <button 
                          type="button" 
                          className="btn" 
                          onClick={testAlertConfig}
                          disabled={isTestingAlerts || isSavingAlerts}
                          style={{
                            background: 'var(--bg-secondary)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                            padding: '8px 16px',
                            fontSize: '13px'
                          }}
                        >
                          {isTestingAlerts ? 'Enviando...' : 'Testar Conexão'}
                        </button>
                        <button 
                          type="button" 
                          className="btn btn-primary" 
                          onClick={saveAlertConfig}
                          disabled={isSavingAlerts || isTestingAlerts}
                          style={{
                            padding: '8px 16px',
                            fontSize: '13px'
                          }}
                        >
                          {isSavingAlerts ? 'Salvando...' : 'Salvar Alterações'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Gerenciamento do Banco de Dados (BadgerDB) */}
                <div className="card" style={{ marginTop: '16px' }}>
                  <div className="card-header">
                    <span className="card-title">
                      <RefreshCw size={16} style={{ marginRight: '6px' }} />
                      Gerenciamento do Banco de Dados (BadgerDB)
                    </span>
                  </div>
                  <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px', borderTop: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div style={{ background: 'var(--bg-primary)', padding: '12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Chaves Registradas</div>
                        <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--text-primary)', marginTop: '4px' }}>
                          {formatNumber(dbStats.keys)}
                        </div>
                      </div>
                      <div style={{ background: 'var(--bg-primary)', padding: '12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Espaço em Disco</div>
                        <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--text-primary)', marginTop: '4px' }}>
                          {dbStats.size ? (dbStats.size / (1024 * 1024)).toFixed(2) + ' MB' : '0.00 MB'}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                      <button 
                        type="button" 
                        className="btn" 
                        onClick={compactDb}
                        style={{
                          background: 'var(--bg-secondary)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                          padding: '8px 16px',
                          fontSize: '13px'
                        }}
                        title="Otimiza a base rodando Garbage Collection em background"
                      >
                        🧹 Compactar
                      </button>
                      <button 
                        type="button" 
                        className="btn btn-danger" 
                        onClick={clearDb}
                        style={{
                          padding: '8px 16px',
                          fontSize: '13px'
                        }}
                        title="Apaga todos os dados e reinicia o banco Badger"
                      >
                        🗑️ Limpar Banco
                      </button>
                    </div>
                  </div>
                </div>

              </div>

              {/* Right Column: Control Panel */}
              <div className="card">
                <div className="card-header">
                  <span className="card-title">
                    <Settings size={18} style={{ marginRight: '6px' }} />
                    Configuração da Busca
                  </span>
                </div>

                <div className="control-panel">
                  
                  {/* Select Range */}
                  <div className="form-group">
                    <label className="form-label">Selecionar Carteira / Range</label>
                    <select 
                      className="form-select" 
                      value={formRange} 
                      onChange={(e) => setFormRange(parseInt(e.target.value))}
                      disabled={status.status === 'running'}
                    >
                      {ranges.map((r) => (
                        <option key={r.id} value={r.id}>
                          Carteira {r.id} (status: {r.status === 1 ? 'Resolvida' : 'Pendente'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Range Information Box */}
                  {activeRangeObj && (
                    <div className="range-details">
                      <div className="range-detail-row">
                        <span className="range-detail-label">Valor Mínimo:</span>
                        <span className="range-detail-val">{activeRangeObj.min}</span>
                      </div>
                      <div className="range-detail-row">
                        <span className="range-detail-label">Valor Máximo:</span>
                        <span className="range-detail-val">{activeRangeObj.max}</span>
                      </div>
                      {activeWalletObj && (
                        <div className="range-detail-row">
                          <span className="range-detail-label">Alvo/Endereço:</span>
                          <span className="range-detail-val" style={{ color: 'var(--brand-color)' }}>
                            {activeWalletObj.address}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mode Select */}
                  <div className="form-group">
                    <label className="form-label">Modo de Busca</label>
                    <div className="modes-grid">
                      <button 
                        type="button"
                        className={`mode-btn ${formMode === 1 ? 'active' : ''}`}
                        onClick={() => setFormMode(1)}
                        disabled={status.status === 'running'}
                      >
                        Início
                      </button>
                      <button 
                        type="button"
                        className={`mode-btn ${formMode === 2 ? 'active' : ''}`}
                        onClick={() => setFormMode(2)}
                        disabled={status.status === 'running'}
                      >
                        Sequencial
                      </button>
                      <button 
                        type="button"
                        className={`mode-btn ${formMode === 3 ? 'active' : ''}`}
                        onClick={() => setFormMode(3)}
                        disabled={status.status === 'running'}
                      >
                        Aleatório
                      </button>
                    </div>
                  </div>

                  {/* Mode-specific Fields */}
                  {formMode === 2 && (
                    <div className="form-group" style={{ animation: 'slideDown var(--transition-fast)' }}>
                      <label className="form-label">Percentual de Início ({formStartPercent}%)</label>
                      <div className="slider-container">
                        <input 
                          type="range" 
                          min="0" 
                          max="100" 
                          step="0.1"
                          value={formStartPercent} 
                          onChange={(e) => setFormStartPercent(parseFloat(e.target.value))}
                          className="slider-input"
                          disabled={status.status === 'running'}
                        />
                        <span className="slider-val">{formStartPercent}%</span>
                      </div>
                      <span className="card-subtitle" style={{ marginTop: '2px' }}>
                        Inicia a varredura sequencial a partir dessa % do range selecionado.
                      </span>
                    </div>
                  )}

                  {formMode === 3 && (
                    <>
                      <div className="form-group" style={{ animation: 'slideDown var(--transition-fast)' }}>
                        <label className="form-label">Base de Dados (Badger DB)</label>
                        <select 
                          className="form-select" 
                          value={formUseDb} 
                          onChange={(e) => setFormUseDb(parseInt(e.target.value))}
                          disabled={status.status === 'running'}
                        >
                          <option value={1}>Utilizar DB (Evita repetições)</option>
                          <option value={2}>Sem DB (Execução direta)</option>
                        </select>
                      </div>

                      <div className="form-group" style={{ animation: 'slideDown var(--transition-fast)' }}>
                        <label className="form-label">Número de Registros Random</label>
                        <input 
                          type="number" 
                          className="form-input"
                          value={formNumRecsRandom}
                          onChange={(e) => setFormNumRecsRandom(parseInt(e.target.value))}
                          disabled={status.status === 'running'}
                          min="1"
                        />
                        <span className="card-subtitle">
                          Quantos registros gerar em sequência antes de sortear outro ponto.
                        </span>
                      </div>
                    </>
                  )}

                  {/* Seletor de Hardware (CPU vs GPU) */}
                  <div className="form-group">
                    <label className="form-label">Motor de Aceleração</label>
                    <div className="modes-grid">
                      <button 
                        type="button"
                        className={`mode-btn ${!formUseGPU ? 'active' : ''}`}
                        onClick={() => setFormUseGPU(false)}
                        disabled={status.status === 'running'}
                      >
                        Processador (CPU)
                      </button>
                      <button 
                        type="button"
                        className={`mode-btn ${formUseGPU ? 'active' : ''} ${!status.gpuAvailable ? 'disabled-btn' : ''}`}
                        onClick={() => {
                          if (status.gpuAvailable) setFormUseGPU(true);
                        }}
                        disabled={status.status === 'running' || !status.gpuAvailable}
                        title={!status.gpuAvailable ? 'GPU Indisponível (cacachavecuda.exe não encontrado)' : ''}
                      >
                        NVIDIA CUDA (GPU)
                      </button>
                    </div>
                    {!status.gpuAvailable && (
                      <span className="card-subtitle" style={{ color: 'var(--color-error)', marginTop: '4px' }}>
                        * GPU desabilitada (cacachavecuda.exe ausente na pasta raiz).
                      </span>
                    )}
                  </div>

                  {/* Configurações Avançadas de GPU */}
                  {formUseGPU && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', animation: 'slideDown var(--transition-fast)', marginBottom: '12px' }}>
                      <div 
                        onClick={() => setShowGPUAdvanced(!showGPUAdvanced)} 
                        style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center', 
                          cursor: 'pointer', 
                          padding: '10px 12px', 
                          background: 'var(--bg-primary)', 
                          border: '1px solid var(--border-subtle)', 
                          borderRadius: '6px',
                          color: 'var(--text-primary)',
                          fontSize: '14px',
                          fontWeight: '600'
                        }}
                      >
                        <span>⚙️ Configurações Avançadas de GPU</span>
                        <span>{showGPUAdvanced ? '▲' : '▼'}</span>
                      </div>
                      
                      {showGPUAdvanced && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '12px', border: '1px solid var(--border-subtle)', borderRadius: '6px', background: 'var(--bg-primary)' }}>
                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: '12px' }}>Grid Size (Blocks)</label>
                            <input 
                              type="number" 
                              className="form-input" 
                              style={{ padding: '8px 12px', fontSize: '13px' }}
                              value={formGPUBlocks} 
                              onChange={(e) => setFormGPUBlocks(parseInt(e.target.value) || 0)}
                              disabled={status.status === 'running'}
                            />
                            <span className="card-subtitle" style={{ fontSize: '11px' }}>Padrão: 4096. Aumentar se sua GPU for de alta performance.</span>
                          </div>
                          
                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: '12px' }}>Block Size (Threads)</label>
                            <input 
                              type="number" 
                              className="form-input" 
                              style={{ padding: '8px 12px', fontSize: '13px' }}
                              value={formGPUBlockSize} 
                              onChange={(e) => setFormGPUBlockSize(parseInt(e.target.value) || 0)}
                              disabled={status.status === 'running'}
                            />
                            <span className="card-subtitle" style={{ fontSize: '11px' }}>Padrão: 256. (Recomendado múltiplos de 32: 128, 256, 512).</span>
                          </div>

                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: '12px' }}>Streams CUDA</label>
                            <input 
                              type="number" 
                              className="form-input" 
                              style={{ padding: '8px 12px', fontSize: '13px' }}
                              value={formGPUStreams} 
                              onChange={(e) => setFormGPUStreams(parseInt(e.target.value) || 0)}
                              disabled={status.status === 'running'}
                            />
                            <span className="card-subtitle" style={{ fontSize: '11px' }}>Padrão: 8. Melhora concorrência de memória na GPU.</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* CPU Workers Slider */}
                  {!formUseGPU && (
                    <div className="form-group" style={{ animation: 'slideDown var(--transition-fast)' }}>
                      <label className="form-label">Threads / CPUs de Trabalho</label>
                      <div className="slider-container">
                        <input 
                          type="range" 
                          min="1" 
                          max={status.maxCpus || 8} 
                          value={formCpus} 
                          onChange={(e) => setFormCpus(parseInt(e.target.value))}
                          className="slider-input"
                          disabled={status.status === 'running'}
                        />
                        <span className="slider-val">{formCpus}</span>
                      </div>
                      <span className="card-subtitle">
                        Selecione quantos cores do processador dedicar à mineração.
                      </span>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="action-buttons" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {status.status === 'running' ? (
                      <button 
                        type="button" 
                        className="btn btn-danger" 
                        onClick={stopSearch}
                        disabled={isSubmitting}
                        style={{ width: '100%' }}
                      >
                        <Square size={16} />
                        Parar Busca
                      </button>
                    ) : (
                      <>
                        <button 
                          type="button" 
                          className="btn btn-primary" 
                          onClick={startSearch}
                          disabled={isSubmitting}
                          style={{ width: '100%' }}
                        >
                          <Play size={16} />
                          Iniciar Busca
                        </button>
                        <button 
                          type="button" 
                          className="btn btn-auto" 
                          onClick={startQuickAutoSearch}
                          disabled={isSubmitting}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px'
                          }}
                        >
                          🚀 Auto-Busca Rápida
                        </button>
                      </>
                    )}
                  </div>

                </div>
              </div>

            </div>

            {/* Found Keys Table Section */}
            <section className="found-keys-section">
              <div className="section-header">
                <h2 className="section-title">
                  <Wallet size={20} style={{ color: 'var(--brand-color)' }} />
                  Chaves Encontradas (Resultados)
                  <span className="results-badge">{foundKeys.length} chaves</span>
                </h2>
                {foundKeys.length > 0 && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={clearFoundKeys}
                      className="btn"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                        padding: '8px 16px',
                        fontSize: '13px',
                        borderRadius: '6px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={14} style={{ marginRight: '6px' }} />
                      Limpar Resultados
                    </button>
                    <a 
                      href={`${API_BASE}/api/download`} 
                      download 
                      className="btn" 
                      style={{ 
                        backgroundColor: 'var(--bg-secondary)', 
                        borderColor: 'var(--border-subtle)', 
                        color: 'var(--text-primary)',
                        padding: '8px 16px',
                        fontSize: '13px',
                        textDecoration: 'none',
                        borderRadius: '6px',
                        display: 'inline-flex',
                        alignItems: 'center'
                      }}
                    >
                      <Download size={14} style={{ marginRight: '6px' }} />
                      Baixar TXT
                    </a>
                  </div>
                )}
              </div>

              {foundKeys.length > 0 ? (
                <div className="table-wrapper">
                  <table className="results-table">
                    <thead>
                      <tr>
                        <th>Data/Hora</th>
                        <th>Carteira Alvo</th>
                        <th>Chave Privada (Hex)</th>
                        <th>Formato WIF (Importável)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {foundKeys.map((k, idx) => (
                        <tr key={idx}>
                          <td>{k.date}</td>
                          <td>
                            <span 
                              style={{ 
                                color: 'var(--color-success)', 
                                fontWeight: '600', 
                                background: 'var(--color-success-soft)', 
                                padding: '2px 8px', 
                                borderRadius: '4px' 
                              }}
                            >
                              {k.wallet}
                            </span>
                          </td>
                          <td className="mono-cell">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                              {k.privateKey}
                              <button 
                                onClick={() => copyToClipboard(k.privateKey, `priv-${idx}`)} 
                                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                                title="Copiar Chave Privada"
                              >
                                {copiedKey === `priv-${idx}` ? <Check size={14} style={{ color: 'var(--color-success)' }} /> : <Copy size={14} />}
                              </button>
                            </span>
                          </td>
                          <td className="mono-cell wif-cell">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                              {k.wif}
                              <button 
                                onClick={() => copyToClipboard(k.wif, `wif-${idx}`)} 
                                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                                title="Copiar WIF"
                              >
                                {copiedKey === `wif-${idx}` ? <Check size={14} style={{ color: 'var(--color-success)' }} /> : <Copy size={14} />}
                              </button>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="card">
                  <div className="empty-state">
                    <AlertCircle size={40} className="empty-state-icon" />
                    <h4>Nenhuma chave encontrada ainda</h4>
                    <p>Inicie a busca em algum range para testar chaves privadas contra as carteiras alvo.</p>
                  </div>
                </div>
              )}
            </section>
          </>
        ) : activeTab === 'ranges' ? (
          /* Range Manager Tab with 2 columns */
          <div className="ranges-layout-grid">
            
            {/* Left Column: Ranges Table */}
            <div className="ranges-list-panel">
              <div className="search-bar-container">
                <input 
                  type="text" 
                  placeholder="Filtrar por número da carteira, min ou max hex..." 
                  className="search-input"
                  value={rangeSearch}
                  onChange={(e) => setRangeSearch(e.target.value)}
                  style={{ width: '100%' }}
                />
              </div>

              <div className="ranges-table-container" style={{ maxHeight: '650px', overflowY: 'auto' }}>
                <table className="results-table">
                  <thead>
                    <tr>
                      <th># ID</th>
                      <th>Valor Mínimo (Hex)</th>
                      <th>Valor Máximo (Hex)</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRanges.map((r) => (
                      <tr key={r.id}>
                        <td style={{ fontWeight: 'bold' }}>Carteira {r.id}</td>
                        <td className="mono-cell" style={{ fontSize: '11px' }}>{r.min}</td>
                        <td className="mono-cell" style={{ fontSize: '11px' }}>{r.max}</td>
                        <td>
                          <span className={`badge-status ${r.status === 1 ? 'solved' : 'active'}`}>
                            {r.status === 1 ? 'Resolvida' : 'Pendente'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {filteredRanges.length === 0 && (
                      <tr>
                        <td colSpan="4" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                          Nenhum range corresponde aos termos da pesquisa.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Column: Custom Wallets Editor & Slicing Tool Calculator */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              
              {/* Card 1: Custom Wallets Editor */}
              <div className="card">
                <div className="card-header">
                  <span className="card-title">
                    <Wallet size={16} style={{ marginRight: '6px', color: 'var(--brand-color)' }} />
                    Gerenciar Carteiras Alvo (wallets.json)
                  </span>
                </div>
                <div style={{ padding: '16px', borderTop: '1px solid var(--border-subtle)' }}>
                  
                  {/* Add Wallet Form */}
                  <form onSubmit={handleAddWallet} style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="Adicionar novo endereço BTC"
                      value={newWalletAddress}
                      onChange={(e) => setNewWalletAddress(e.target.value)}
                      style={{ flex: 1, padding: '8px 12px', fontSize: '13px' }}
                    />
                    <button type="submit" className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '13px' }}>
                      Adicionar
                    </button>
                  </form>

                  {/* List of current wallets */}
                  <div style={{ maxHeight: '250px', overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '6px' }}>
                    {wallets.length > 0 ? (
                      <table className="results-table" style={{ margin: 0 }}>
                        <thead>
                          <tr>
                            <th># ID</th>
                            <th>Endereço Carteira</th>
                            <th style={{ textAlign: 'right' }}>Ação</th>
                          </tr>
                        </thead>
                        <tbody>
                          {wallets.map((w) => (
                            <tr key={w.id}>
                              <td style={{ fontWeight: 'bold' }}>{w.id}</td>
                              <td className="mono-cell" style={{ fontSize: '12px', color: 'var(--text-primary)' }}>{w.address}</td>
                              <td style={{ textAlign: 'right' }}>
                                <button 
                                  type="button" 
                                  onClick={() => handleDeleteWallet(w.address)}
                                  style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: 'var(--color-error)',
                                    cursor: 'pointer',
                                    fontSize: '12px',
                                    padding: '2px 6px'
                                  }}
                                  title="Remover Carteira Alvo"
                                >
                                  🗑️ Remover
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                        Nenhuma carteira carregada.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 2: Slicing Tool Calculator */}
              <div className="card">
                <div className="card-header">
                  <span className="card-title">
                    <Layers size={16} style={{ marginRight: '6px', color: 'var(--brand-color)' }} />
                    Divisor de Ranges (Slicing Tool)
                  </span>
                </div>
                <div style={{ padding: '16px', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '12px' }}>Selecionar Range Alvo</label>
                    <select 
                      className="form-select" 
                      value={sliceRangeId} 
                      onChange={(e) => setSliceRangeId(parseInt(e.target.value))}
                      style={{ padding: '8px 12px', fontSize: '13px' }}
                    >
                      {ranges.map((r) => (
                        <option key={r.id} value={r.id}>
                          Carteira / Range {r.id}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '12px' }}>Quantidade de Divisões (Fatias)</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      value={sliceCount}
                      onChange={(e) => setSliceCount(parseInt(e.target.value) || 1)}
                      min="1"
                      max="128"
                      style={{ padding: '8px 12px', fontSize: '13px' }}
                    />
                  </div>

                  <button 
                    type="button" 
                    className="btn btn-primary" 
                    onClick={calculateSlices}
                    style={{ padding: '8px 16px', fontSize: '13px', width: '100%' }}
                  >
                    Calcular Fatias (BigInt)
                  </button>

                  {calculatedSlices.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
                      <div style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-primary)' }}>
                        Fatias Geradas:
                      </div>
                      <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '6px', fontSize: '12px' }}>
                        {calculatedSlices.map((slice) => (
                          <div 
                            key={slice.index} 
                            style={{ 
                              padding: '10px', 
                              borderBottom: slice.index === calculatedSlices.length ? 'none' : '1px solid var(--border-subtle)',
                              background: slice.index % 2 === 0 ? 'var(--bg-primary)' : 'var(--bg-secondary)' 
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', color: 'var(--brand-color)', marginBottom: '4px' }}>
                              <span>Fatia #{slice.index} ({slice.startPercent}% - {slice.endPercent}%)</span>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-muted)' }}>
                              <div><span style={{ color: 'var(--text-primary)' }}>Start:</span> {slice.startHex}</div>
                              <div><span style={{ color: 'var(--text-primary)' }}>End:</span> {slice.endHex}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                </div>
              </div>

            </div>
          </div>
        ) : activeTab === 'cluster' ? (
          /* Cluster Manager Tab */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="card">
              <div className="card-header">
                <span className="card-title">
                  <Share2 size={18} style={{ marginRight: '6px', color: 'var(--brand-color)' }} />
                  Configuração do Cluster (Multi-Máquinas)
                </span>
              </div>
              <div style={{ padding: '16px', borderTop: '1px solid var(--border-subtle)' }}>
                <form onSubmit={saveClusterConfig} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  
                  <div className="form-group">
                    <label className="form-label">Modo de Operação</label>
                    <div className="modes-grid">
                      <button 
                        type="button"
                        className={`mode-btn ${clusterConfig.mode === 0 ? 'active' : ''}`}
                        onClick={() => setClusterConfig({ ...clusterConfig, mode: 0 })}
                      >
                        Desativado (Solo)
                      </button>
                      <button 
                        type="button"
                        className={`mode-btn ${clusterConfig.mode === 1 ? 'active' : ''}`}
                        onClick={() => setClusterConfig({ ...clusterConfig, mode: 1 })}
                      >
                        Master (Servidor Central)
                      </button>
                      <button 
                        type="button"
                        className={`mode-btn ${clusterConfig.mode === 2 ? 'active' : ''}`}
                        onClick={() => setClusterConfig({ ...clusterConfig, mode: 2 })}
                      >
                        Worker (Cliente de Busca)
                      </button>
                    </div>
                    <span className="card-subtitle" style={{ marginTop: '6px' }}>
                      {clusterConfig.mode === 0 && "Sua máquina rodará de forma independente, sem reportar ou receber dados de cluster."}
                      {clusterConfig.mode === 1 && "Esta máquina centralizará as estatísticas de velocidade e chaves testadas por todos os Workers."}
                      {clusterConfig.mode === 2 && "Esta máquina enviará seus status de busca periodicamente para o servidor Master."}
                    </span>
                  </div>

                  {clusterConfig.mode === 2 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', animation: 'slideDown var(--transition-fast)' }}>
                      <div className="form-group">
                        <label className="form-label">URL do Master</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          placeholder="http://192.168.1.100:8080"
                          value={clusterConfig.masterUrl}
                          onChange={(e) => setClusterConfig({ ...clusterConfig, masterUrl: e.target.value })}
                          style={{ padding: '8px 12px', fontSize: '13px' }}
                        />
                        <span className="card-subtitle">Endereço IP e porta onde o btcgo Master está rodando.</span>
                      </div>

                      <div className="form-group">
                        <label className="form-label">Nome Identificador do Worker</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          placeholder="Ex: PC-Gamer-CUDA"
                          value={clusterConfig.workerName}
                          onChange={(e) => setClusterConfig({ ...clusterConfig, workerName: e.target.value })}
                          style={{ padding: '8px 12px', fontSize: '13px' }}
                        />
                        <span className="card-subtitle">Um nome exclusivo para identificar esta máquina no painel.</span>
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="btn btn-primary" style={{ padding: '8px 24px', fontSize: '13px' }}>
                      Salvar Configurações
                    </button>
                  </div>

                </form>
              </div>
            </div>

            {clusterConfig.mode === 1 && (
              <div className="card">
                <div className="card-header">
                  <span className="card-title">
                    <Activity size={18} style={{ marginRight: '6px', color: 'var(--brand-color)' }} />
                    Workers Ativos Conectados ({clusterWorkers.length})
                  </span>
                </div>
                <div style={{ padding: '16px', borderTop: '1px solid var(--border-subtle)' }}>
                  {clusterWorkers.length > 0 ? (
                    <div className="table-wrapper">
                      <table className="results-table" style={{ margin: 0 }}>
                        <thead>
                          <tr>
                            <th>Nome do Worker</th>
                            <th>Hardware</th>
                            <th>Velocidade</th>
                            <th>Chaves Testadas</th>
                            <th>Status</th>
                            <th>Última Chave Privada</th>
                            <th>Último Reporte</th>
                          </tr>
                        </thead>
                        <tbody>
                          {clusterWorkers.map((w, idx) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{w.name}</td>
                              <td>
                                <span style={{ 
                                  background: w.hardware.includes('GPU') ? 'var(--brand-color)' : 'var(--bg-secondary)', 
                                  color: w.hardware.includes('GPU') ? '#fff' : 'var(--text-primary)',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  fontSize: '11px',
                                  fontWeight: '600'
                                }}>
                                  {w.hardware}
                                </span>
                              </td>
                              <td style={{ color: 'var(--brand-color)', fontWeight: 'bold' }}>
                                {formatNumber(Math.floor(w.speed))} ch/s
                              </td>
                              <td>{formatNumber(w.keysChecked)}</td>
                              <td>
                                <span className={`badge-status ${w.status === 'running' ? 'solved' : 'active'}`} style={{ textTransform: 'capitalize' }}>
                                  {w.status === 'running' ? 'Buscando' : 'Inativo'}
                                </span>
                              </td>
                              <td className="mono-cell" style={{ fontSize: '11px', maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis' }} title={w.currentKey}>
                                {w.currentKey || '-'}
                              </td>
                              <td style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
                                {w.lastReport ? new Date(w.lastReport).toLocaleTimeString() : '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="empty-state" style={{ padding: '32px' }}>
                      <AlertCircle size={40} className="empty-state-icon" />
                      <h4>Nenhum Worker Conectado</h4>
                      <p>Certifique-se de que os workers estejam configurados e apontando para este computador Master.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* BIP39 Tools Tab */
          <div className="bip39-panel">
            <div className="bip39-tabs">
              <button 
                className={`bip39-tab-btn ${bip39Mode === 'generator' ? 'active' : ''}`}
                onClick={() => setBip39Mode('generator')}
              >
                Gerador de Sementes
              </button>
              <button 
                className={`bip39-tab-btn ${bip39Mode === 'validator' ? 'active' : ''}`}
                onClick={() => setBip39Mode('validator')}
              >
                Validador de Seed
              </button>
              <button 
                className={`bip39-tab-btn ${bip39Mode === 'recovery' ? 'active' : ''}`}
                onClick={() => setBip39Mode('recovery')}
              >
                Recuperador de Palavra Perdida
              </button>
            </div>

            <div className="card bip39-content-card">
              {bip39Mode === 'generator' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">Tamanho da Frase</label>
                    <div className="modes-grid">
                      <button 
                        type="button" 
                        className={`mode-btn ${genWordCount === 12 ? 'active' : ''}`}
                        onClick={() => setGenWordCount(12)}
                      >
                        12 Palavras (128-bit)
                      </button>
                      <button 
                        type="button" 
                        className={`mode-btn ${genWordCount === 24 ? 'active' : ''}`}
                        onClick={() => setGenWordCount(24)}
                      >
                        24 Palavras (256-bit)
                      </button>
                    </div>
                  </div>

                  <div className="action-buttons">
                    <button type="button" className="btn btn-primary" onClick={handleGenerateMnemonic}>
                      <RefreshCw size={16} style={{ marginRight: '6px' }} />
                      Gerar Nova Frase
                    </button>
                  </div>

                  {generatedSeed && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                      <label className="form-label">Semente Gerada</label>
                      <div className="bip39-words-grid">
                        {generatedSeed.split(' ').map((word, idx) => (
                          <div key={idx} className="bip39-word-badge">
                            <span className="bip39-word-num">{(idx + 1).toString().padStart(2, '0')}</span>
                            <span className="bip39-word-text">{word}</span>
                          </div>
                        ))}
                      </div>
                      <div className="action-buttons">
                        <button 
                          type="button" 
                          className="btn" 
                          style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                          onClick={() => copyToClipboard(generatedSeed, 'gen-seed')}
                        >
                          {copiedKey === 'gen-seed' ? <Check size={16} style={{ color: 'var(--color-success)' }} /> : <Copy size={16} />}
                          Copiar Frase Completa
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {bip39Mode === 'validator' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">Cole sua Frase Mnemônica (12, 15, 18, 21 ou 24 palavras)</label>
                    <textarea 
                      className="form-input" 
                      style={{ minHeight: '100px', resize: 'vertical', fontFamily: 'var(--font-mono)' }}
                      placeholder="Ex: abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about"
                      value={validationSeed}
                      onChange={(e) => {
                        setValidationSeed(e.target.value);
                        setValidationResult(null);
                      }}
                    />
                  </div>

                  <div className="action-buttons">
                    <button type="button" className="btn btn-primary" onClick={handleValidateMnemonic}>
                      Validar Semente
                    </button>
                  </div>

                  {validationResult && (
                    <div className={`validation-box ${validationResult.isValid ? 'valid' : 'invalid'}`}>
                      {validationResult.isValid ? (
                        <>
                          <CheckCircle size={20} />
                          <span>Frase mnemônica BIP39 VÁLIDA (Checksum correto).</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle size={20} />
                          <span>ERRO: {validationResult.error}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {bip39Mode === 'recovery' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">
                      Frase com Palavra Perdida (substitua a palavra esquecida por um "?")
                    </label>
                    <textarea 
                      className="form-input" 
                      style={{ minHeight: '100px', resize: 'vertical', fontFamily: 'var(--font-mono)' }}
                      placeholder="Ex: abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon ?"
                      value={recoverySeed}
                      onChange={(e) => {
                        setRecoverySeed(e.target.value);
                        setRecoveryResult(null);
                      }}
                    />
                    <span className="card-subtitle">
                      O solucionador testará todas as 2048 palavras oficiais do dicionário BIP39 em lote no seu navegador para encontrar quais palavras satisfazem o checksum correto.
                    </span>
                  </div>

                  <div className="action-buttons">
                    <button 
                      type="button" 
                      className="btn btn-primary" 
                      onClick={handleRecoverMissingWord}
                      disabled={isRecovering}
                    >
                      {isRecovering ? (
                        <>
                          <RefreshCw className="spin-animation" size={16} />
                          Processando...
                        </>
                      ) : (
                        'Recuperar Palavra Perdida'
                      )}
                    </button>
                  </div>

                  {recoveryResult && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                      {recoveryResult.success ? (
                        <>
                          <div className="validation-box valid">
                            <CheckCircle size={20} />
                            <span>
                              Busca concluída! Encontrado(s) {recoveryResult.candidates.length} candidato(s) válido(s) para a posição {recoveryResult.missingIndex}.
                            </span>
                          </div>

                          {recoveryResult.candidates.length > 0 ? (
                            <div className="candidates-list">
                              {recoveryResult.candidates.map((cand, idx) => (
                                <span key={idx} className="candidate-badge">
                                  {cand}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div className="validation-box invalid">
                              <AlertCircle size={20} />
                              <span>Nenhuma das 2048 palavras válidas do BIP39 satisfez o checksum para essa frase. Certifique-se de que as outras palavras estão escritas corretamente.</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="validation-box invalid">
                          <AlertCircle size={20} />
                          <span>ERRO: {recoveryResult.error}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

      </main>
    </div>
  );
}

export default App;
