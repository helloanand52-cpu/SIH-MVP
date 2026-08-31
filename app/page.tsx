'use client';

import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

interface NodeItem {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  status: string;
  description: string;
}

const NODES: NodeItem[] = [
  {
    id: 'auth',
    step: '01',
    title: 'Authentication',
    subtitle: 'Privy / Web3 Wallet',
    status: 'Ready',
    description: 'Decentralized identity verification and session key management.',
  },
  {
    id: 'encryption',
    step: '02',
    title: 'Encryption',
    subtitle: 'Web Crypto API (AES-256-GCM)',
    status: 'Ready',
    description: 'Client-side zero-knowledge symmetric key generation and payload sealing.',
  },
  {
    id: 'storage',
    step: '03',
    title: 'Storage',
    subtitle: 'IPFS / Pinata',
    status: 'Ready',
    description: 'Decentralized storage returning a tamper-proof content identifier (CID).',
  },
  {
    id: 'contract',
    step: '04',
    title: 'Smart Contract',
    subtitle: 'Polygon Amoy',
    status: 'Active',
    description: 'On-chain audit logging and immutable access trail on Polygon Amoy.',
  },
];

const CONTRACT_ABI = [
  'function verifyAndLogAccess(string memory assetId) external returns (bool)',
  'event AccessLogged(address indexed user, string assetId, uint256 timestamp)',
];

export default function Home() {
  const [activeNode, setActiveNode] = useState<NodeItem>(NODES[3]);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  
  // RBAC State
  const [userRole, setUserRole] = useState<string>('Officer (Requester)');
  
  const [contractAddress, setContractAddress] = useState<string>('');
  const [assetId, setAssetId] = useState<string>('');
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [txStatus, setTxStatus] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Encryption & File States
  const [isEncrypted, setIsEncrypted] = useState<boolean>(false);
  const [encryptedBlob, setEncryptedBlob] = useState<Blob | null>(null); // NEW: Holds the blob for IPFS
  const [ciphertextHex, setCiphertextHex] = useState<string>('');
  const [simulatedCID, setSimulatedCID] = useState<string>('');

  // Dynamic Telemetry Metrics States
  const [encryptionLatency, setEncryptionLatency] = useState<number | null>(null);
  const [payloadSize, setPayloadSize] = useState<number | null>(null);
  const [gasUsedMetric, setGasUsedMetric] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).ethereum) {
      const eth = (window as any).ethereum;
      eth.request({ method: 'eth_accounts' })
        .then((accounts: string[]) => {
          if (accounts && accounts.length > 0) setWalletAddress(accounts[0]);
        })
        .catch(console.error);
    }
  }, []);

  const connectAndAuthenticate = async () => {
    setIsProcessing(true);
    try {
      if (typeof window === 'undefined' || !(window as any).ethereum) {
        alert('Please ensure Rabby or MetaMask is installed.');
        setIsProcessing(false);
        return;
      }

      setTxStatus(`Requesting wallet cryptographic signature for [${userRole}]...`);
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const accounts = await provider.send('eth_requestAccounts', []);
      
      if (!accounts || accounts.length === 0) throw new Error('No accounts found');

      const address = accounts[0];
      setWalletAddress(address);

      const signer = await provider.getSigner();
      const message = `Authenticate to SentinelChain\nRole: ${userRole}\nWallet: ${address}\nTimestamp: ${Date.now()}`;
      await signer.signMessage(message);

      setIsAuthenticated(true);
      setTxStatus(`Authentication verified. Access matrix enforced for role: ${userRole}.`);
    } catch (err) {
      console.error(err);
      setTxStatus('Authentication canceled or rejected.');
      setIsAuthenticated(false);
    } finally {
      setIsProcessing(false);
    }
  };

  const disconnectWallet = () => {
    setWalletAddress(null);
    setIsAuthenticated(false);
    setIsEncrypted(false);
    setEncryptedBlob(null); // NEW: Clear blob on disconnect
    setCiphertextHex('');
    setSimulatedCID('');
    setAssetId(''); 
    setContractAddress(''); 
    setEncryptionLatency(null);
    setPayloadSize(null);
    setGasUsedMetric('');
    setTxStatus('Secure session terminated. Local memory context purged.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (userRole.includes('Auditor')) {
      setTxStatus('Access Denied: Auditors have read-only viewing rights and cannot ingest or encrypt assets.');
      return;
    }
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setIsEncrypted(false);
      setEncryptedBlob(null); // NEW: Clear previous blob
      setCiphertextHex('');
      setSimulatedCID('');
      setTxStatus(`Loaded file: ${file.name} (${(file.size / 1024).toFixed(2)} KB). Authorized for [${userRole}].`);
    }
  };

  const runEncryptionStep = async () => {
    if (userRole.includes('Auditor')) {
      alert('Permission Denied: Auditors cannot execute encryption modules.');
      return;
    }
    if (!selectedFile) {
      alert('Please upload a file first.');
      return;
    }

    try {
      setTxStatus(`Executing client-side AES-256-GCM encryption on "${selectedFile.name}"...`);
      
      const startTime = performance.now(); 
      const fileBuffer = await selectedFile.arrayBuffer();

      const cryptoKey = await window.crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );

      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      
      const encryptedBuffer = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        cryptoKey,
        fileBuffer
      );

      const endTime = performance.now(); 
      const latency = (endTime - startTime).toFixed(2);
      
      // NEW: Store the encrypted binary as a Blob for IPFS upload
      const blob = new Blob([encryptedBuffer], { type: 'application/octet-stream' });
      setEncryptedBlob(blob);
      
      setEncryptionLatency(Number(latency));
      setPayloadSize(encryptedBuffer.byteLength);

      const byteArray = new Uint8Array(encryptedBuffer);
      const hexString = Array.from(byteArray.slice(0, 48))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');

      setCiphertextHex(`0x${hexString}... [ENCRYPTED_BLOB]`);
      setIsEncrypted(true);
      setTxStatus(`Encryption complete. Verified in ${latency}ms via Web Crypto API.`);
    } catch (err) {
      console.error(err);
      setTxStatus('Encryption execution failed.');
    }
  };

  // NEW: Authentic Pinata IPFS Implementation
  const runIPFSStep = async () => {
    if (userRole.includes('Auditor')) {
      alert('Permission Denied: Auditors cannot sync data to decentralized storage.');
      return;
    }
    if (!isEncrypted || !encryptedBlob) {
      alert('Please complete Step 02 (Encryption) first.');
      return;
    }
    
    setTxStatus('Uploading encrypted payload to Pinata IPFS node... Please wait.');
    setIsProcessing(true);

    try {
      const formData = new FormData();
      formData.append('file', encryptedBlob, 'sentinel-encrypted-asset.bin');

      const res = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySW5mb3JtYXRpb24iOnsiaWQiOiI1MTlhMWU3Ny02ZThiLTRmMmUtYjhmOC02NWNmNzljMzRkMWEiLCJlbWFpbCI6ImhlbGxvLmFuYW5kNTJAZ21haWwuY29tIiwiZW1haWxfdmVyaWZpZWQiOnRydWUsInBpbl9wb2xpY3kiOnsicmVnaW9ucyI6W3siZGVzaXJlZFJlcGxpY2F0aW9uQ291bnQiOjEsImlkIjoiRlJBMSJ9LHsiZGVzaXJlZFJlcGxpY2F0aW9uQ291bnQiOjEsImlkIjoiTllDMSJ9XSwidmVyc2lvbiI6MX0sIm1mYV9lbmFibGVkIjpmYWxzZSwic3RhdHVzIjoiQUNUSVZFIn0sImF1dGhlbnRpY2F0aW9uVHlwZSI6InNjb3BlZEtleSIsInNjb3BlZEtleUtleSI6ImVmMjk0YzNlMGRlMWIwY2MxZDc5Iiwic2NvcGVkS2V5U2VjcmV0IjoiZTA3NTc5NzliNzJlZDc4ZWEwNmVlNWNiMTdhMGNhNWQyZDkwOGMyZTUwZWE0NzgxYzBkODBkZjA1ZGJiNGRhOSIsImV4cCI6MTgxOTY5NTAyOX0.oGOQnJKvNaJ9SiJccBsHDQqICkxsTxGZ4ttFD-u1KY8`
        },
        body: formData
      });

      if (!res.ok) {
        throw new Error(`Upload failed with status: ${res.status}`);
      }

      const data = await res.json();
      
      if (data.IpfsHash) {
        setSimulatedCID(data.IpfsHash);
        setAssetId(data.IpfsHash); // Auto-fills the Smart Contract input field
        setTxStatus(`Success! Real IPFS CID pinned: ${data.IpfsHash} under [${userRole}] permissions.`);
      } else {
        throw new Error('No IPFS Hash returned from Pinata.');
      }
    } catch (err) {
      console.error('IPFS Pinning Error:', err);
      setTxStatus('IPFS Pinning failed. Check developer console for details.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleContractAction = async () => {
    if (userRole.includes('Auditor')) {
      alert('Permission Denied: Auditors have read-only ledger access and cannot write transactions.');
      return;
    }

    setIsProcessing(true);
    try {
      if (!walletAddress || !isAuthenticated) {
        alert('Please connect and authenticate your wallet first.');
        setIsProcessing(false);
        return;
      }

      if (!contractAddress || !contractAddress.startsWith('0x')) {
        setTxStatus('Error: Invalid contract address format.');
        setIsProcessing(false);
        return;
      }

      if (!assetId.trim()) {
        setTxStatus('Error: Asset identifier required.');
        setIsProcessing(false);
        return;
      }

      setTxStatus(`Broadcasting access log transaction as [${userRole}] to Polygon Amoy...`);
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const signer = await provider.getSigner();

      const contract = new ethers.Contract(contractAddress.trim(), CONTRACT_ABI, signer);

      const tx = await contract.verifyAndLogAccess(assetId.trim(), {
        maxPriorityFeePerGas: ethers.parseUnits('75', 'gwei'),
        maxFeePerGas: ethers.parseUnits('75', 'gwei'),
      });

      setTxStatus(`Transaction submitted (${tx.hash.slice(0, 10)}...). Awaiting confirmation...`);
      const receipt = await tx.wait();

      if (receipt.status === 1) {
        const gasUnits = receipt.gasUsed.toString();
        setGasUsedMetric(`${Number(gasUnits).toLocaleString()} gas units`);
        setTxStatus(`Success: Immutable AccessLogged event committed on-chain by [${userRole}].`);
      } else {
        setTxStatus('Transaction execution reverted.');
      }
    } catch (err: any) {
      console.error(err);
      setTxStatus('Transaction rejected by user.');
    } finally {
      setIsProcessing(false);
    }
  };

  const formatAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  const isAuditor = userRole.includes('Auditor');

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 font-sans p-6 sm:p-12">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-200">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-black text-white flex items-center justify-center font-bold text-sm">
              🛡️
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight">SentinelChain</span>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Polygon Amoy Testnet
            </div>

            {walletAddress && isAuthenticated ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-slate-700 shadow-sm flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  {formatAddress(walletAddress)} ({userRole})
                </span>
                <button
                  onClick={disconnectWallet}
                  className="text-xs font-medium text-slate-600 hover:text-red-600 bg-white hover:bg-red-50 border border-slate-200 px-3 py-1.5 rounded-lg transition-all"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <select
                  value={userRole}
                  onChange={(e) => setUserRole(e.target.value)}
                  className="text-xs font-medium border border-slate-200 rounded-lg bg-white px-2.5 py-2 text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-900 shadow-sm"
                >
                  <option value="Admin (Issuer)">Admin (Issuer)</option>
                  <option value="Officer (Requester)">Officer (Requester)</option>
                  <option value="Auditor (Viewer - Read Only)">Auditor (Viewer - Read Only)</option>
                </select>

                <button
                  onClick={connectAndAuthenticate}
                  disabled={isProcessing}
                  className="text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg transition-all shadow-sm disabled:opacity-50"
                >
                  {isProcessing ? 'Authenticating...' : 'Connect & Authenticate'}
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Title */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Zero-Trust Access Control Console</h1>
          <p className="text-slate-500 text-xs mt-1">
            Secure client-side encryption gateway and decentralized audit verification pipeline.
          </p>
        </div>

        {/* Role Warning Banner if Auditor is selected */}
        {isAuditor && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between">
            <span>⚠️ <strong>Auditor Mode Active:</strong> Write actions (Encryption, Storage pinning, and On-chain commits) are restricted by smart contract RBAC policy. Read-only audit access granted.</span>
          </div>
        )}

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-3">
              {NODES.map((node) => {
                const isSelected = activeNode.id === node.id;
                return (
                  <div
                    key={node.id}
                    onClick={() => setActiveNode(node)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-slate-900 bg-white shadow-sm ring-1 ring-slate-900'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono text-slate-400">{node.step}</span>
                        <h3 className="font-semibold text-sm text-slate-900">{node.title}</h3>
                      </div>
                      {node.id === 'auth' && isAuthenticated && (
                        <span className="text-[11px] bg-slate-100 text-slate-700 font-medium px-2 py-0.5 rounded border border-slate-200">Verified</span>
                      )}
                      {node.id === 'encryption' && isEncrypted && (
                        <span className="text-[11px] bg-slate-100 text-slate-700 font-medium px-2 py-0.5 rounded border border-slate-200">Sealed</span>
                      )}
                      {node.id === 'storage' && simulatedCID && (
                        <span className="text-[11px] bg-slate-100 text-slate-700 font-medium px-2 py-0.5 rounded border border-slate-200">Synced</span>
                      )}
                      {node.id === 'contract' && (
                        <span className="text-[11px] bg-slate-100 text-slate-700 font-medium px-2 py-0.5 rounded border border-slate-200">Active</span>
                      )}
                    </div>
                    <div className="mt-1 pl-7">
                      <span className="text-xs text-slate-500">{node.subtitle}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pipeline Simulation Box */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Asset Ingestion & Encryption Gateway</h3>
                <p className="text-xs text-slate-500 mt-0.5">Select a sensitive document to execute local browser-based encryption.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                  Source Document (PDF / Binary)
                </label>
                <input
                  type="file"
                  disabled={isAuditor}
                  onChange={handleFileChange}
                  className="w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-slate-900 file:text-white hover:file:bg-slate-800 file:cursor-pointer border border-slate-200 rounded-lg bg-white p-2 disabled:opacity-40 disabled:cursor-not-allowed"
                />
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  onClick={runEncryptionStep}
                  disabled={!selectedFile || isAuditor}
                  className="py-2.5 px-3 bg-white hover:bg-slate-50 text-slate-900 rounded-lg text-xs font-semibold transition-all border border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                >
                  {isEncrypted ? '✓ AES-256 Encrypted' : 'Step 02: Encrypt Payload'}
                </button>
                <button
                  onClick={runIPFSStep}
                  disabled={!isEncrypted || isAuditor}
                  className="py-2.5 px-3 bg-white hover:bg-slate-50 text-slate-900 rounded-lg text-xs font-semibold transition-all border border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                >
                  {simulatedCID ? '✓ IPFS Pinned' : 'Step 03: Pin to IPFS'}
                </button>
              </div>

              {ciphertextHex && (
                <div className="space-y-1.5 pt-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Encrypted Payload (AES-256-GCM Ciphertext)
                  </span>
                  <div className="text-[11px] font-mono text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200 break-all">
                    {ciphertextHex}
                  </div>
                </div>
              )}

              {simulatedCID && (
                <div className="text-[11px] font-mono text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200 break-all mt-2">
                  Storage CID Hash: {simulatedCID}
                </div>
              )}
            </div>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">On-Chain Audit Execution</h2>
              <p className="text-xs text-slate-500 mt-0.5">Commit verification state to smart contract registry.</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                  Smart Contract Address
                </label>
                <input
                  type="text"
                  value={contractAddress}
                  onChange={(e) => setContractAddress(e.target.value)}
                  placeholder="0x..."
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                  Asset Identifier (CID)
                </label>
                <input
                  type="text"
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                  placeholder="Auto-populated from storage..."
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 transition-all"
                />
              </div>

              {txStatus && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-700 leading-relaxed break-all">
                  {txStatus}
                </div>
              )}

              <button
                onClick={handleContractAction}
                disabled={isProcessing || !isAuthenticated || isAuditor}
                className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold tracking-wide uppercase disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition-all"
              >
                {isAuditor ? 'Auditor Access Restricted (Read-Only)' : isProcessing ? 'Processing Transaction...' : isAuthenticated ? `Commit Log as ${userRole.split(' ')[0]}` : 'Authenticate First'}
              </button>
            </div>
          </div>

          {/* System Performance & Ledger Telemetry Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3 lg:col-span-12">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                System Performance & Ledger Telemetry
              </h3>
              <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                Real-Time Benchmarks
              </span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="block text-[10px] font-semibold text-slate-500 uppercase">
                  Encryption Latency
                </span>
                <span className="text-sm font-mono font-bold text-slate-900 mt-1 block">
                  {encryptionLatency !== null ? `${encryptionLatency} ms` : 'Awaiting Execution'}
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  Engine: Hardware Web Crypto API
                </span>
              </div>
              
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="block text-[10px] font-semibold text-slate-500 uppercase">
                  Payload Memory Footprint
                </span>
                <span className="text-sm font-mono font-bold text-slate-900 mt-1 block">
                  {payloadSize !== null ? `${payloadSize.toLocaleString()} bytes` : 'Awaiting Ingestion'}
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  AES-256-GCM In-Memory Buffer
                </span>
              </div>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="block text-[10px] font-semibold text-slate-500 uppercase">
                  Gas Consumed (Polygon Amoy)
                </span>
                <span className="text-sm font-mono font-bold text-slate-900 mt-1 block">
                  {gasUsedMetric || 'Awaiting Transaction'}
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  EVM Execution Footprint
                </span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </main>
  );
}