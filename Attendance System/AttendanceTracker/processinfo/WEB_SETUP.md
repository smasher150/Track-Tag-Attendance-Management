# Web Configuration Guide

## ✅ Web Support Enabled

Web platform has been successfully configured for the MarkMe Attendance app.

## ⚠️ Important: Maps on Web

The app uses `react-native-maps` which is a native-only library. For web, a fallback implementation using Google Maps iframe is provided. The map functionality on web is limited compared to native platforms:

- **Native (iOS/Android):** Full-featured maps with markers, circles, polylines
- **Web:** Google Maps embed with basic viewing (markers/circles not fully interactive)

To use full map features, use the native mobile app.

## Configuration

### 1. Platform Added
- `"web"` added to `platforms` array in `app.json`

### 2. Dependencies Installed
- `react-dom@19.1.0` - React DOM renderer for web
- `react-native-web@^0.21.0` - React Native components for web

### 3. Web Configuration
The following web settings are configured in `app.json`:
- **Bundler:** Metro
- **Output:** Static
- **Name:** MarkMe Attendance
- **Theme Color:** #667eea
- **Background Color:** #ffffff
- **Display:** Standalone (PWA-ready)
- **Splash Screen:** Configured

## Running on Web

### Start Development Server
```bash
npm start
# Then press 'w' to open in web browser
```

Or directly:
```bash
npm run web
# or
npx expo start --web
```

### Build for Production
```bash
npx expo export --platform web
```

This creates a `dist` folder with static files ready to deploy.

**Note:** For Metro bundler, use `expo export --platform web` instead of `expo export:web`

## Web-Specific Considerations

### Features That Work on Web
✅ Authentication (Login/Signup)
✅ Navigation
✅ Theme switching
✅ Data storage (AsyncStorage)
✅ Basic UI components
✅ Forms and inputs

### Features with Limitations on Web
⚠️ **Location Services:**
- Uses browser geolocation API
- Background location not available
- Geo-fencing may be less accurate

⚠️ **Camera/Face Verification:**
- Uses `getUserMedia` API
- May require HTTPS in production
- Browser permissions needed

⚠️ **Push Notifications:**
- Uses Web Push API (different from mobile)
- Requires service worker setup
- Browser support varies

⚠️ **Maps:**
- Uses web Google Maps
- Different implementation than native

### Browser Requirements
- Modern browser with ES6+ support
- Chrome, Firefox, Safari, Edge (latest versions)
- HTTPS required for camera/location in production

## Deployment

### Static Hosting
The web build can be deployed to:
- **Netlify:** `npx expo export --platform web && netlify deploy --dir=dist`
- **Vercel:** `npx expo export --platform web && vercel --cwd dist`
- **GitHub Pages:** Upload `dist` folder
- **AWS S3:** Upload `dist` folder to S3 bucket

### Environment Variables
For production, set:
- `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` (if using maps)
- Any other API keys needed

## Troubleshooting

### Issue: "Module not found" errors
**Solution:**
```bash
npm install
npx expo start --clear
```

### Issue: Camera not working
**Solution:**
- Ensure HTTPS (required for getUserMedia)
- Check browser permissions
- Use Chrome/Firefox (best support)

### Issue: Location not working
**Solution:**
- Grant browser location permission
- Use HTTPS in production
- Check browser console for errors

### Issue: Styles not loading
**Solution:**
```bash
npx expo start --clear --web
```

## Testing

1. **Start web server:**
   ```bash
   npm run web
   ```

2. **Open browser:**
   - Default: http://localhost:8081
   - Or the URL shown in terminal

3. **Test features:**
   - Login/Signup
   - Navigation
   - Theme switching
   - Location (if granted permission)
   - Camera (if granted permission)

## Notes

- Web version uses browser APIs instead of native modules
- Some features may behave differently than mobile
- PWA features (offline, install) can be added via service workers
- For best experience, use mobile app for full feature set

---

**Status:** ✅ Web support enabled and configured
**Next:** Test web build and fix any platform-specific issues

