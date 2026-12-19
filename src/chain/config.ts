import type { Network } from '../types';

/** gRPC-web lightwalletd proxies (browsers cannot speak plain gRPC). */
export const LIGHTWALLETD_URL: Record<Network, string> = {
  main: 'https://zjs.zec.rocks/mainnet',
  test: 'https://zjs.zec.rocks/testnet',
};
