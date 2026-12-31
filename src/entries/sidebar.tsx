import * as React from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import { SidebarPreview } from "@/components/surfaces/sidebar-preview";
import { useCurrencySettings } from "@/lib/currency";
import {
  openDashboardTab,
  openPddOrdersPage,
  useExtensionOrders,
} from "@/lib/extension-storage";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@mantine/core/styles.css";
import "@/styles/motion.css";
import { mantineCssVariablesResolver, mantineTheme } from "@/theme";

function SidebarApp() {
  const { settings, setCurrency, setRateMode } = useCurrencySettings();
  const {
    orders,
    isLoaded,
    isSampleData,
    isExtracting,
    extractStatus,
    traceSyncStatus,
    scanOrdersPage,
  } = useExtensionOrders();

  const combinedStatus = traceSyncStatus?.running
    ? traceSyncStatus.message
    : extractStatus ?? traceSyncStatus?.message ?? null;

  return (
    <main
      style={{
        width: 400,
        maxHeight: 590,
        overflowX: "hidden",
        overflowY: "auto",
        padding: 8,
        boxSizing: "border-box",
      }}
    >
      {isLoaded && (
        <SidebarPreview
          orders={orders}
          currencySettings={settings}
          onChangeCurrency={setCurrency}
          onChangeRateMode={setRateMode}
          onOpenDashboard={openDashboardTab}
          onOpenPddOrders={() => void openPddOrdersPage()}
          onExtract={scanOrdersPage}
          isExtracting={isExtracting || Boolean(traceSyncStatus?.running)}
          extractStatus={combinedStatus}
          isSampleData={isSampleData}
          maxBodyHeight={516}
        />
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MantineProvider
      theme={mantineTheme}
      cssVariablesResolver={mantineCssVariablesResolver}
      defaultColorScheme="auto"
    >
      <SidebarApp />
    </MantineProvider>
  </React.StrictMode>
);
