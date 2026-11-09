# FitStake

Responsive FitStake demo for phone and desktop browsers. It can be installed as a Progressive Web App when served from localhost or HTTPS.

## Run locally

Open PowerShell in this folder and run:

```powershell
python -m http.server 4173 --bind 127.0.0.1
```

On Windows, use `py` in place of `python` if needed. Then open [http://127.0.0.1:4173](http://127.0.0.1:4173). To view the phone layout, narrow the browser window or use its device preview.

## Demo flow

1. On **Tổng quan**, select **Check-in tại gym** to create a code for the current commitment. Close the code dialog before opening reception.
2. Open **Quầy lễ tân** (**Gym demo** on mobile) in the same browser and choose **Dùng mã mẫu**.
3. Confirm the check-in and return to the dashboard to see the updated progress and Fit Points.
4. Use **Cam kết của tôi** to choose a new target from one to five sessions over seven days.

The demo stores a sample profile, commitments, check-ins, and points in this browser's local storage. The displayed QR code contains the same demo code used by the reception flow. Reception currently validates the six-digit code by manual entry. Camera scanning is not implemented yet.

## Scope

This first build is a frontend prototype. It does not connect to an API, database, wallet, or Avalanche. Check-ins and Fit Points are local demo data. No real money, deposits, penalties, transferable tokens, yield, or real transactions are involved.
