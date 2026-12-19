package app.ninenineninestreak;

import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.os.Build;
import android.util.Log;

import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "Backup")
public class BackupPlugin extends Plugin {
    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        String fileName = call.getString("fileName");
        String content = call.getString("content");
        if (fileName == null || content == null) {
            call.reject("A file name and backup content are required.");
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, fileName);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                Uri downloads = DocumentsContract.buildDocumentUri(
                    "com.android.externalstorage.documents", "primary:Download"
                );
                intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI, downloads);
            } catch (Exception ignored) {
                // Android will show its normal save-location picker.
            }
        }
        startActivityForResult(call, intent, "handleCreateDocumentResult");
    }

    @ActivityCallback
    private void handleCreateDocumentResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != android.app.Activity.RESULT_OK || result.getData() == null
                || result.getData().getData() == null) {
            call.reject("Backup save was cancelled.");
            return;
        }

        Uri uri = result.getData().getData();
        String content = call.getString("content");
        try (OutputStream output = getContext().getContentResolver().openOutputStream(uri, "w")) {
            if (output == null) throw new java.io.IOException("Could not open the selected file.");
            output.write(content.getBytes(StandardCharsets.UTF_8));
            output.flush();
            JSObject response = new JSObject();
            response.put("uri", uri.toString());
            call.resolve(response);
        } catch (Exception error) {
            Log.e("BackupPlugin", "Unable to write backup file", error);
            call.reject("Could not write the backup file.", error);
        }
    }
}
