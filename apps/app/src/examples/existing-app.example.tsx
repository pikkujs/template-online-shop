import { rpc } from '@/pikku/rpc.gen'

// @snippet start ea-start-loader
// a TanStack Start loader: on the server it forwards the visitor's cookie
export const loadItem = ({ params }: { params: { itemId: string } }) =>
  rpc().invoke('getItem', { itemId: params.itemId })
// @snippet end ea-start-loader
