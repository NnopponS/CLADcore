# CLADcore

Private study site for one person. This repository holds the app and an encrypted copy of the content. Without the login the content cannot be read.

```
npm ci
npm run dev        # local, reads content/ directly, no login
npm run lock       # check content/ and encrypt it into public/vault/
npm test
npm run build      # -> dist/
```

- `content/` (lessons, exams, pictures, PDFs) and `.login.local` stay on the owner's computer and are git-ignored. Back up both.
- To change the login, edit `.login.local`, run `npm run lock`, commit `public/vault` and push. Copies made earlier still open with the old login.
- Home > Save for offline stores all lessons and pictures (still encrypted) on that device; the PDFs are not included.
- Progress stays in each browser. Export / Import on the Home screen moves it between devices.

Pushing to `main` deploys to GitHub Pages.
