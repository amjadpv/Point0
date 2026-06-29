import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

// Web Bluetooth Types
interface BluetoothDevice {
    id: string;
    name?: string;
    gatt?: {
        connect: () => Promise<BluetoothRemoteGATTServer>;
        connected: boolean;
        disconnect: () => void;
    };
    addEventListener?: (type: string, listener: (event: any) => void) => void;
}
interface BluetoothRemoteGATTServer {
    getPrimaryService: (service: string | number) => Promise<BluetoothRemoteGATTService>;
    getPrimaryServices: (service?: string | number) => Promise<BluetoothRemoteGATTService[]>;
    disconnect: () => void;
}
interface BluetoothRemoteGATTService {
    getCharacteristic: (characteristic: string | number) => Promise<BluetoothRemoteGATTCharacteristic>;
    getCharacteristics: (characteristic?: string | number) => Promise<BluetoothRemoteGATTCharacteristic[]>;
}
interface BluetoothRemoteGATTCharacteristic {
    writeValue: (value: BufferSource) => Promise<void>;
    properties: { write: boolean; writeWithoutResponse: boolean };
}

// Global Navigator extension for TS
declare global {
    interface Navigator {
        bluetooth?: {
            requestDevice: (options: any) => Promise<BluetoothDevice>;
            getDevices: () => Promise<BluetoothDevice[]>;
        };
    }
}

interface PrinterContextType {
    printMethod: 'browser' | 'bluetooth';
    setPrintMethod: (method: 'browser' | 'bluetooth') => void;
    connectedDeviceName: string | null;
    deviceId: string | null;
    isConnected: boolean;
    isScanning: boolean;
    error: string | null;
    scanAndConnect: () => Promise<void>;
    disconnect: () => void;
    printRaw: (data: Uint8Array) => Promise<void>;
    printText: (text: string) => Promise<void>;
    deviceObject: BluetoothDevice | null;
}

const PrinterContext = createContext<PrinterContextType | undefined>(undefined);

const STORAGE_KEY_PRINT_METHOD = "pos_print_method";
const STORAGE_KEY_BT_DEVICE_NAME = "pos_bt_device_name";
const STORAGE_KEY_BT_DEVICE_ID = "pos_bt_device_id";

export function PrinterProvider({ children }: { children: ReactNode }) {
    const [printMethod, setPrintState] = useState<'browser' | 'bluetooth'>(() => {
        return (localStorage.getItem(STORAGE_KEY_PRINT_METHOD) as 'browser' | 'bluetooth') || 'browser';
    });

    const [connectedDeviceName, setConnectedDeviceName] = useState<string | null>(() => {
        return localStorage.getItem(STORAGE_KEY_BT_DEVICE_NAME);
    });

    const [deviceId, setDeviceId] = useState<string | null>(() => {
        return localStorage.getItem(STORAGE_KEY_BT_DEVICE_ID);
    });

    const [deviceObject, setDeviceObject] = useState<BluetoothDevice | null>(null);
    const [isConnected, setIsConnected] = useState(false); // Explicit connection state
    const [isScanning, setIsScanning] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const setPrintMethod = (method: 'browser' | 'bluetooth') => {
        setPrintState(method);
        localStorage.setItem(STORAGE_KEY_PRINT_METHOD, method);
        setError(null);
    };

    // Helper to handle disconnection
    const handleDisconnect = () => {
        console.log("Printer disconnected.");
        setIsConnected(false);
        // We keep deviceObject and ID to allow reconnection, but status is disconnected
    };

    // Helper to setup device after finding it
    const setupDevice = async (device: BluetoothDevice) => {
        setDeviceObject(device);
        setConnectedDeviceName(device.name || "Unknown Device");
        setDeviceId(device.id);

        localStorage.setItem(STORAGE_KEY_BT_DEVICE_NAME, device.name || "Unknown Device");
        localStorage.setItem(STORAGE_KEY_BT_DEVICE_ID, device.id);

        // Attach disconnect listener
        device.addEventListener?.('gattserverdisconnected', handleDisconnect);

        try {
            if (device.gatt) {
                if (!device.gatt.connected) {
                    await device.gatt.connect();
                }
                setIsConnected(true);
                console.log("Printer connected successfully:", device.name);
            }
        } catch (err) {
            console.error("Connection failed:", err);
            setError("Connection failed: " + (err as Error).message);
            setIsConnected(false);
        }
    };

    // Auto-reconnect on mount
    useEffect(() => {
        const autoConnect = async () => {
            // Check if API is available
            if (!navigator.bluetooth || !navigator.bluetooth.getDevices) {
                console.log("Web Bluetooth getDevices not supported.");
                return;
            }

            const savedId = localStorage.getItem(STORAGE_KEY_BT_DEVICE_ID);
            if (!savedId) {
                console.log("No saved printer ID found.");
                return;
            }

            try {
                console.log("Attempting auto-reconnect to device ID:", savedId);
                const devices = await navigator.bluetooth.getDevices();
                console.log("Found permitted devices:", devices.length);

                const device = devices.find(d => d.id === savedId);

                if (device) {
                    console.log("Found matching device:", device.name);
                    await setupDevice(device);
                } else {
                    console.log("Saved device not found in permitted list.");
                }
            } catch (err) {
                console.error("Auto-reconnect failed:", err);
            }
        };

        // Small delay to ensure browser is ready
        const timer = setTimeout(autoConnect, 1000);
        return () => clearTimeout(timer);
    }, []);

    const scanAndConnect = async () => {
        if (!navigator.bluetooth) {
            setError("Web Bluetooth is not supported. Please use Chrome/Edge.");
            return;
        }

        setIsScanning(true);
        setError(null);

        try {
            const device = await navigator.bluetooth.requestDevice({
                acceptAllDevices: true,
                optionalServices: [
                    '000018f0-0000-1000-8000-00805f9b34fb',
                    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
                    '0000af30-0000-1000-8000-00805f9b34fb',
                    '0000ff00-0000-1000-8000-00805f9b34fb',
                ]
            });

            if (device) {
                await setupDevice(device);
            }
        } catch (err) {
            console.error("Bluetooth Scan Error:", err);
            setError((err as Error).message);
        } finally {
            setIsScanning(false);
        }
    };

    const disconnect = () => {
        if (deviceObject?.gatt?.connected) {
            deviceObject.gatt.disconnect();
        }
        setDeviceObject(null);
        setConnectedDeviceName(null);
        setDeviceId(null);
        setIsConnected(false);
        localStorage.removeItem(STORAGE_KEY_BT_DEVICE_NAME);
        localStorage.removeItem(STORAGE_KEY_BT_DEVICE_ID);
    };

    const getGattCharacteristic = async (): Promise<BluetoothRemoteGATTCharacteristic> => {
        if (!deviceObject) {
            throw new Error("No printer connected. Please reconnect in settings.");
        }

        // Try to reconnect if needed
        if (!deviceObject.gatt?.connected) {
            console.log("GATT disconnected. Reconnecting...");
            await deviceObject.gatt?.connect();
            setIsConnected(true);
        }

        const server = deviceObject.gatt;
        if (!server) throw new Error("No GATT Server");

        const services = await (server as any).getPrimaryServices?.().catch(() => []) || [];

        if (services.length > 0) {
            for (const service of services) {
                const characteristics = await service.getCharacteristics();
                for (const c of characteristics) {
                    if (c.properties.write || c.properties.writeWithoutResponse) {
                        return c;
                    }
                }
            }
        }

        throw new Error("No writable characteristic found on printer.");
    };

    const printRaw = async (data: Uint8Array) => {
        try {
            setError(null);
            const char = await getGattCharacteristic();

            const CHUNK_SIZE = 100;
            for (let i = 0; i < data.length; i += CHUNK_SIZE) {
                const chunk = data.slice(i, i + CHUNK_SIZE);
                await char.writeValue(chunk);
                await new Promise(r => setTimeout(r, 20));
            }

        } catch (err) {
            console.error("Print Raw Error:", err);
            setError("Print Failed: " + (err as Error).message);
            setIsConnected(false); // Assume disconnected on error
            throw err;
        }
    };

    const printText = async (text: string) => {
        const encoder = new TextEncoder();
        const data = encoder.encode(text);
        await printRaw(data);
    };

    return (
        <PrinterContext.Provider value={{
            printMethod,
            setPrintMethod,
            connectedDeviceName,
            deviceId,
            isConnected,
            isScanning,
            error,
            scanAndConnect,
            disconnect,
            printRaw,
            printText,
            deviceObject
        }}>
            {children}
        </PrinterContext.Provider>
    );
}

export function usePrinter() {
    const context = useContext(PrinterContext);
    if (context === undefined) {
        throw new Error('usePrinter must be used within a PrinterProvider');
    }
    return context;
}
