import { Button } from "../ui/Button";
import { Card, CardContent } from "../ui/Card";
import { Printer, Bluetooth, Laptop, AlertCircle, Check } from "lucide-react";
import { usePrinter } from "../../contexts/PrinterContext";

export function PrinterSettings() {
    const {
        printMethod,
        setPrintMethod,
        connectedDeviceName,
        isScanning,
        error,
        scanAndConnect,
        disconnect,
        printText,
        deviceObject,
        deviceId
    } = usePrinter();

    const handleTestPrint = async () => {
        if (printMethod === 'browser') {
            window.print();
            return;
        }

        if (!deviceId) {
            alert("No printer connected.");
            return;
        }

        try {
            // ESC/POS Commands
            const ESC = '\x1B';
            const GS = '\x1D';
            const INIT = ESC + '@';
            const CENTER = ESC + 'a' + '\x01';
            const LEFT = ESC + 'a' + '\x00';
            const BOLD_ON = ESC + 'E' + '\x01';
            const BOLD_OFF = ESC + 'E' + '\x00';
            const CUT = GS + 'V' + '\x41' + '\x00'; // Full cut

            const text =
                INIT +
                CENTER + BOLD_ON + "POINT0 POS\n" + BOLD_OFF +
                "Test Receipt\n" +
                "--------------------------------\n" +
                LEFT +
                "Printer Connection: OK\n" +
                "Bluetooth: Connected\n" +
                "Date: " + new Date().toLocaleTimeString() + "\n" +
                "--------------------------------\n" +
                CENTER + "Thank you!\n\n\n\n" + // Feed
                CUT;

            await printText(text);
            alert("Sent test print!");

        } catch (err) {
            console.error("Print Error:", err);
            alert("Print Failed: " + (err as Error).message);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-medium leading-6 text-slate-900 flex items-center gap-2">
                    <Printer className="h-5 w-5 text-slate-500" />
                    Printer Settings
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                    Choose how you want to print receipts.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Browser Print Option */}
                <div
                    className={`relative rounded-xl border-2 p-4 cursor-pointer transition-all ${printMethod === 'browser'
                            ? 'border-primary bg-primary/5'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                    onClick={() => setPrintMethod('browser')}
                >
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${printMethod === 'browser' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-500'}`}>
                                <Laptop className="h-6 w-6" />
                            </div>
                            <div>
                                <h4 className="font-semibold text-slate-900">System / Browser</h4>
                                <p className="text-xs text-slate-500 mt-1">Use standard browser print dialog. Compatible with all printers (USB, WiFi, AirPrint).</p>
                            </div>
                        </div>
                        {printMethod === 'browser' && <Check className="h-5 w-5 text-primary" />}
                    </div>
                </div>

                {/* Bluetooth Print Option */}
                <div
                    className={`relative rounded-xl border-2 p-4 cursor-pointer transition-all ${printMethod === 'bluetooth'
                            ? 'border-primary bg-primary/5'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                    onClick={() => setPrintMethod('bluetooth')}
                >
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${printMethod === 'bluetooth' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-500'}`}>
                                <Bluetooth className="h-6 w-6" />
                            </div>
                            <div>
                                <h4 className="font-semibold text-slate-900">Bluetooth Thermal</h4>
                                <p className="text-xs text-slate-500 mt-1">Connect directly to a Bluetooth ESC/POS printer. Best for mobile/tablet POS.</p>
                            </div>
                        </div>
                        {printMethod === 'bluetooth' && <Check className="h-5 w-5 text-primary" />}
                    </div>
                </div>
            </div>

            {/* Bluetooth Configuration Area */}
            {printMethod === 'bluetooth' && (
                <Card className="border-primary/20 bg-slate-50">
                    <CardContent className="p-4 space-y-4">
                        <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-slate-700">Paired Device:</span>
                            <span className="text-sm font-bold text-slate-900">
                                {connectedDeviceName || "None"}
                            </span>
                        </div>

                        {error && (
                            <div className="flex items-start gap-2 text-xs text-red-600 bg-red-50 p-2 rounded">
                                <AlertCircle className="h-4 w-4 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        {!deviceObject && deviceId && (
                            <div className="flex items-start gap-2 text-xs text-amber-600 bg-amber-50 p-2 rounded">
                                <AlertCircle className="h-4 w-4 shrink-0" />
                                <span>To print via Bluetooth after refresh, please Scan/Connect again.</span>
                            </div>
                        )}

                        <div className="flex gap-2">
                            <Button
                                onClick={scanAndConnect}
                                disabled={isScanning}
                                className="flex-1"
                            >
                                {isScanning ? "Scanning..." : (connectedDeviceName ? "Change Printer" : "Connect Printer")}
                            </Button>

                            {connectedDeviceName && (
                                <Button variant="outline" onClick={handleTestPrint}>
                                    Test Print
                                </Button>
                            )}

                            {connectedDeviceName && (
                                <Button variant="ghost" className="text-red-500 hover:bg-red-50" onClick={disconnect}>
                                    Forget
                                </Button>
                            )}
                        </div>

                        <p className="text-[10px] text-slate-400">
                            Note: Web Bluetooth requires a secure connection (HTTPS) and a compatible browser (Chrome/Edge). Direct functionality resets on page refresh.
                        </p>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
