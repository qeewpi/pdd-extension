import * as React from "react";
import {
  Box,
  Button,
  Container,
  Flex,
  Group,
  MantineProvider,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import { Moon01, Sun } from "@untitledui/icons";
import { DashboardView } from "@/components/surfaces/dashboard-view";
import { SidebarPreview } from "@/components/surfaces/sidebar-preview";
import { SAMPLE_ORDERS } from "@/data/sample-orders";
import { useCurrencySettings } from "@/lib/currency";
import { mantineTheme } from "@/theme";

export function App() {
  const [dark, setDark] = React.useState(false);
  const [showSidebarAlongside, setShowSidebarAlongside] = React.useState(true);
  const {
    settings: currencySettings,
    setCurrency,
    setRateMode,
    setRate,
    resetRate,
    refreshLiveRates,
    isRefreshingRates,
    rateError,
  } = useCurrencySettings();

  return (
    <MantineProvider
      theme={mantineTheme}
      forceColorScheme={dark ? "dark" : "light"}
    >
      <Notifications position="bottom-right" />
      <Box mih="100vh" bg="var(--mantine-color-body)">
        <Box
          component="nav"
          bg="var(--mantine-color-body)"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 30,
            borderBottom: "1px solid var(--mantine-color-default-border)",
          }}
        >
          <Container size={1440} px="lg" py="sm">
            <Group justify="space-between" wrap="wrap" gap="sm">
              <Group gap="xs" wrap="nowrap">
                <ThemeIcon size="md" radius="md" fw={700}>
                  P
                </ThemeIcon>
                <Stack gap={0}>
                  <Title order={5}>PDD Extension — Mantine UI</Title>
                  <Text size="xs" c="dimmed">
                    Native @mantine/core · @mantine/notifications · Light &amp; Dark
                  </Text>
                </Stack>
              </Group>

              <Group gap="xs">
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => setShowSidebarAlongside((v) => !v)}
                >
                  {showSidebarAlongside ? "Hide Sidebar" : "Show Sidebar"}
                </Button>
                <Button
                  size="sm"
                  variant="default"
                  leftSection={dark ? <Sun size={16} /> : <Moon01 size={16} />}
                  onClick={() => setDark((d) => !d)}
                >
                  {dark ? "Light Mode" : "Dark Mode"}
                </Button>
              </Group>
            </Group>
          </Container>
        </Box>

        <Container component="main" size={1440} p="lg">
          <Flex
            direction={{ base: "column", xl: "row" }}
            align="flex-start"
            gap="lg"
          >
            {showSidebarAlongside && (
              <Stack gap="xs" w={{ base: "100%", xl: 400 }} style={{ flexShrink: 0 }}>
                <Text size="xs" fw={600} tt="uppercase" c="dimmed">
                  Firefox Sidebar Surface (400px)
                </Text>
                <SidebarPreview
                  orders={SAMPLE_ORDERS}
                  currencySettings={currencySettings}
                  onChangeCurrency={setCurrency}
                  onChangeRateMode={setRateMode}
                  onOpenDashboard={() => setShowSidebarAlongside(false)}
                />
              </Stack>
            )}
            <Stack gap="xs" style={{ flex: 1, minWidth: 0, width: "100%" }}>
              <Text size="xs" fw={600} tt="uppercase" c="dimmed">
                Full-Tab Orders Dashboard (Consolidated by Tracking #)
              </Text>
              <DashboardView
                orders={SAMPLE_ORDERS}
                currencySettings={currencySettings}
                onChangeCurrency={setCurrency}
                onChangeRateMode={setRateMode}
                onChangeRate={setRate}
                onResetRate={resetRate}
                onRefreshRates={refreshLiveRates}
                isRefreshingRates={isRefreshingRates}
                rateError={rateError}
              />
            </Stack>
          </Flex>
        </Container>
      </Box>
    </MantineProvider>
  );
}

export default App;
