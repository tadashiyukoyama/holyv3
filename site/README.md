# Holywater Public Site

Site publico oficial do restaurante, consumindo o app principal Holywater como fonte de verdade.

## Rodar local

```powershell
cd D:\HolywaterJundiai\Source\holywater-reservas\site
npm install
npm run dev
```

Abra: http://localhost:3001

## Contrato

- O login do sistema aponta para o app principal Holywater
- WhatsApp, horario, localizacao, eventos e slots de reserva vem do snapshot publico do app principal
- Reservas e chat do site passam pelo bridge server-side do Holywater
