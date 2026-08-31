# GauAmrut Production Hosting Profile

## Selected Initial Architecture

Deploy GauAmrut on one Ubuntu 24.04 LTS virtual private server using the existing Docker Compose stack.

- 2 shared vCPUs
- 4 GB RAM
- 80 GB or larger SSD
- Static public IPv4 address
- Data center geographically close to the dairy users
- Daily provider snapshot plus encrypted off-server application backups
- Ports 80 and 443 public; SSH restricted to administrator IPs
- MySQL and backend ports bound only to `127.0.0.1`

This is appropriate for the initial family-business rollout. Move MySQL to a managed database or a separate server when sustained CPU exceeds 70%, memory exceeds 80%, disk exceeds 70%, or availability requirements no longer permit a single-server maintenance window.

## Reference Provider

The reference deployment is a DigitalOcean Basic Droplet with 2 vCPUs, 4 GB RAM, and 80 GB SSD. The published price was USD 24 per month when this profile was written. Equivalent VPS providers are acceptable when they meet the same requirements.

- [DigitalOcean Droplet pricing](https://www.digitalocean.com/pricing/droplets)
- [Ubuntu release lifecycle](https://ubuntu.com/project/docs/release-team/list-of-releases/)

Provider snapshots are not the only backup. GauAmrut database backups must also be copied to storage outside the VPS and tested with `npm run backup:restore-drill`.

## Persistent Storage

- `mysql_data`: primary MySQL data; provider snapshot enabled
- `backup_data`: local compressed database backups
- Off-server copy: encrypted object storage or a second trusted storage account
- Retention: 7 daily, 4 weekly, and 12 monthly restore points

## Required Host Controls

- SSH keys only; disable password authentication and root SSH login
- Automatic Ubuntu security updates
- UFW default-deny incoming
- Allow OpenSSH only from trusted administrator IPs when possible
- Allow ports 80 and 443 publicly
- Do not allow public access to ports 3306, 5000, 6379, or 8080
- Enable provider monitoring for CPU, RAM, disk, and host availability
- Alert before disk usage reaches 80%

## Capacity Review

Review resource usage after the staging trial and again after the first production month. Upgrade vertically before adding replicas because the current deployment uses one MySQL primary and local backup volume.
