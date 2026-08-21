/**
 * RPS - Web3 Wallet Interface & Provider Simulation
 * Structured to allow dropping in ethers.js / wagmi / solana web3.js in production.
 */

import { store } from './state.js';
import { audio } from './audio.js';
import { serverApi } from './mockServer.js';

class WalletController {
  constructor() {
    this.modal = null;
  }

  init() {
    this.modal = document.getElementById('wallet-modal');
  }

  openConnectModal() {
    audio.play('UI_CLICK');
    const modal = document.getElementById('wallet-modal');
    if (modal) modal.classList.add('active');
  }

  closeConnectModal() {
    audio.play('UI_CLICK');
    const modal = document.getElementById('wallet-modal');
    if (modal) modal.classList.remove('active');
  }

  async connect(providerType = 'MetaMask') {
    audio.play('UI_CLICK');
    const mockAddresses = {
      MetaMask: '0x3B99f8A718f4A10a658514A0F90635C6b820bE95',
      Phantom: '8Xvr8v3YFjK5D7a3Ue5C91P2B1k8wS9zX7gK3yZ6u',
      WalletConnect: '0x8192aF4129b0394A71295D31D567B1028741Ab7C'
    };

    const address = mockAddresses[providerType] || mockAddresses.MetaMask;
    
    // Simulate wallet popup connection
    this.closeConnectModal();

    store.updateWallet({
      connected: true,
      address,
      provider: providerType,
      network: providerType === 'Phantom' ? 'Solana Mainnet' : 'Arbitrum One'
    });

    audio.play('MATCH_FOUND');
  }

  disconnect() {
    audio.play('UI_CLICK');
    store.updateWallet({
      connected: false,
      address: null,
      provider: null
    });
  }

  formatAddress(addr) {
    if (!addr) return '';
    if (addr.length < 12) return addr;
    return addr.substring(0, 6) + '...' + addr.substring(addr.length - 4);
  }

  // --- DEPOSIT & WITHDRAWAL MODAL ACTIONS ---

  openDepositModal() {
    audio.play('UI_CLICK');
    const modal = document.getElementById('deposit-modal');
    if (modal) modal.classList.add('active');
  }

  closeDepositModal() {
    audio.play('UI_CLICK');
    const modal = document.getElementById('deposit-modal');
    if (modal) modal.classList.remove('active');
  }

  async handleDeposit(amount) {
    const num = Number(amount);
    if (isNaN(num) || num <= 0) return { error: 'Please enter a valid amount' };

    audio.play('UI_CLICK');
    const res = await serverApi.processDeposit(store.getState().wallet.address, num);
    
    if (res.success) {
      store.updateCoins(num);
      store.updateWallet({
        transactions: [
          {
            id: 'tx_' + Date.now(),
            type: 'Deposit (Web3)',
            amount: num,
            time: 'Just now',
            status: 'Confirmed',
            hash: res.txHash
          },
          ...store.getState().wallet.transactions
        ]
      });
      this.closeDepositModal();
      audio.play('VICTORY');
      return { success: true };
    }
  }

  openWithdrawModal() {
    audio.play('UI_CLICK');
    const modal = document.getElementById('withdraw-modal');
    if (modal) modal.classList.add('active');
  }

  closeWithdrawModal() {
    audio.play('UI_CLICK');
    const modal = document.getElementById('withdraw-modal');
    if (modal) modal.classList.remove('active');
  }

  async handleWithdraw(amount, targetAddress) {
    const num = Number(amount);
    const balance = store.getState().player.rpsCoins;

    if (isNaN(num) || num <= 0) return { error: 'Invalid withdrawal amount' };
    if (num > balance) return { error: 'Insufficient RPS Coin balance' };

    audio.play('UI_CLICK');
    const res = await serverApi.processWithdraw(targetAddress, num);

    if (res.success) {
      store.updateCoins(-num);
      store.updateWallet({
        transactions: [
          {
            id: 'tx_' + Date.now(),
            type: 'Withdrawal (Web3)',
            amount: -num,
            time: 'Just now',
            status: 'Confirmed',
            hash: res.txHash
          },
          ...store.getState().wallet.transactions
        ]
      });
      this.closeWithdrawModal();
      audio.play('SELECTION');
      return { success: true };
    }
  }
}

export const wallet = new WalletController();
