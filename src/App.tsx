import { useState, useEffect } from 'react'
import { isConnected, getUserInfo, signTransaction } from "@stellar/freighter-api";
import * as StellarSdk from "@stellar/stellar-sdk";
import { Users, CreditCard, ChevronRight, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

const HORIZON_URL = "https://horizon-testnet.stellar.org";
const server = new StellarSdk.Horizon.Server(HORIZON_URL);

function App() {
  const [walletConnected, setWalletConnected] = useState(false);
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState("0");
  
  // Split Logic
  const [totalAmount, setTotalAmount] = useState("10");
  const [participants, setParticipants] = useState("2");
  const [recipient, setRecipient] = useState("");
  
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [msg, setMsg] = useState("");
  const [hash, setHash] = useState("");

  const splitShare = (parseFloat(totalAmount) / Math.max(1, parseInt(participants))).toFixed(2);

  const checkWallet = async () => {
    if (await isConnected()) {
      const info = await getUserInfo();
      if (info?.publicKey) {
        setWalletConnected(true);
        setAddress(info.publicKey);
        updateBalance(info.publicKey);
      }
    }
  };

  const updateBalance = async (pubKey: string) => {
    try {
      const acc = await server.loadAccount(pubKey);
      const b = acc.balances.find(x => x.asset_type === "native");
      setBalance(b?.balance || "0");
    } catch (e) { console.error(e); }
  };

  const connect = async () => {
    const info = await getUserInfo();
    if (info?.publicKey) {
      setWalletConnected(true);
      setAddress(info.publicKey);
      updateBalance(info.publicKey);
    }
  };

  const sendShare = async () => {
    if (!recipient || parseFloat(splitShare) <= 0) return;
    
    setStatus("loading");
    setMsg("Initializing cosmic transfer...");
    
    try {
      const sourceAcc = await server.loadAccount(address);
      const tx = new StellarSdk.TransactionBuilder(sourceAcc, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: StellarSdk.Networks.TESTNET,
      })
        .addOperation(StellarSdk.Operation.payment({
          destination: recipient,
          asset: StellarSdk.Asset.native(),
          amount: splitShare,
        }))
        .setTimeout(30)
        .build();

      const xdr = await signTransaction(tx.toXDR(), { network: "TESTNET" });
      const resp = await server.submitTransaction(
        StellarSdk.TransactionBuilder.fromXDR(xdr, HORIZON_URL)
      );

      setStatus("success");
      setMsg(`Transfer complete! ${splitShare} XLM sent.`);
      setHash(resp.hash);
      updateBalance(address);
    } catch (e: any) {
      setStatus("error");
      setMsg(e.message || "Transfer failed.");
    }
  };

  useEffect(() => { checkWallet(); }, []);

  return (
    <div className="container">
      <div className="glass-panel">
        <header className="header">
          <h1 className="title">COSMIC_SPLIT</h1>
          <p className="subtitle">Divide expenses across the galaxy</p>
        </header>

        {!walletConnected ? (
          <button className="btn btn-primary" onClick={connect}>
            Connect Freighter Wallet
          </button>
        ) : (
          <>
            <div style={{ textAlign: 'center' }}>
              <div className="balance-pill">
                <CreditCard size={14} />
                <span>{parseFloat(balance).toLocaleString()} XLM</span>
              </div>
            </div>

            <div className="field">
              <label className="label">Total Amount (XLM)</label>
              <input 
                type="number" 
                className="input" 
                value={totalAmount}
                onChange={e => setTotalAmount(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="label">Number of Participants</label>
              <div className="input-container">
                <input 
                  type="number" 
                  className="input" 
                  value={participants}
                  onChange={e => setParticipants(e.target.value)}
                />
                <Users size={18} style={{ position: 'absolute', right: '1.25rem', top: '1.1rem', color: 'var(--text-secondary)' }} />
              </div>
            </div>

            <div className="split-result">
              <p className="result-label">Each Share</p>
              <p className="result-value">{splitShare} XLM</p>
            </div>

            <div className="field">
              <label className="label">Send Share To</label>
              <input 
                className="input" 
                placeholder="Recipient Stellar Address" 
                value={recipient}
                onChange={e => setRecipient(e.target.value)}
              />
            </div>

            <button 
              className="btn btn-primary" 
              onClick={sendShare}
              disabled={status === "loading" || !recipient}
            >
              {status === "loading" ? (
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                  <Loader2 className="animate-spin" size={18} />
                  Splitting...
                </span>
              ) : (
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                  Confirm Transfer
                  <ChevronRight size={18} />
                </span>
              )}
            </button>
          </>
        )}

        {status !== "idle" && (
          <div className={`status ${status === 'success' ? 'status-success' : 'status-error'}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center' }}>
              {status === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
              <span>{msg}</span>
            </div>
            {hash && (
              <a 
                href={`https://stellar.expert/explorer/testnet/tx/${hash}`} 
                target="_blank" 
                rel="noopener noreferrer"
                style={{ display: 'block', marginTop: '0.5rem', color: 'inherit', fontSize: '0.8rem' }}
              >
                View Transaction
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default App
