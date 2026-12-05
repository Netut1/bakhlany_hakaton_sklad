import './styles.css'

/** Публичное API библиотеки */
export { SmartWarehouse } from './SmartWarehouse'
export { createMockAdapters } from '../adapters/mock'
export { browserStorage } from './storage'
export type {
  SmartWarehouseProps, WmsAdapters, WmsConfig, WmsEvent, User, Role,
  DataPort, RequestsPort, ImportPort, ScannerPort, AuthPort, StoragePort,
} from './ports'
export type {
  Product, Location, StockRow, Task, TaskType, TaskStatus, Operation, Snapshot,
  Result, ScanResult, NewTask, Req, Msg, ReqStatus, WmsApi,
} from '../api/types'
export const VERSION = '1.0.0'
