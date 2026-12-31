# Operations

Hosted on EasyPanel `portfolio/grantflow`, deployed by hand from `main`, one replica, with a persistent volume on `/data`.

- Health: `/healthz`.
- Back up: Settings → Download records, plus uploaded files from each grant. Copy the volume for a full backup.
- Sign-in values are in the service environment. A restart signs you out.
