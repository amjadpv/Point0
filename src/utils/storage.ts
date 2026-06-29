import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../config/firebase';

// Maximum file size: 5MB
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Allowed file types
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

/**
 * Validates an image file for upload
 */
export function validateLogoFile(file: File): { valid: boolean; error?: string } {
    if (!ALLOWED_TYPES.includes(file.type)) {
        return {
            valid: false,
            error: 'Invalid file type. Please upload a PNG, JPG, or WebP image.'
        };
    }

    if (file.size > MAX_FILE_SIZE) {
        return {
            valid: false,
            error: 'File size exceeds 5MB. Please upload a smaller image.'
        };
    }

    return { valid: true };
}

/**
 * Uploads a logo to Firebase Storage and returns the download URL
 * @param file - The image file to upload
 * @param organizationId - The organization ID to associate with the logo
 * @returns The download URL of the uploaded logo
 */
export async function uploadLogo(file: File, organizationId: string): Promise<string> {
    try {
        // Validate file
        const validation = validateLogoFile(file);
        if (!validation.valid) {
            throw new Error(validation.error);
        }

        // Create a reference to the file location
        const fileExtension = file.name.split('.').pop();
        const fileName = `logos/${organizationId}/logo.${fileExtension}`;
        const storageRef = ref(storage, fileName);

        // Upload the file
        const snapshot = await uploadBytes(storageRef, file, {
            contentType: file.type,
            customMetadata: {
                uploadedAt: new Date().toISOString(),
                organizationId
            }
        });

        // Get the download URL
        const downloadURL = await getDownloadURL(snapshot.ref);
        return downloadURL;
    } catch (error) {
        console.error('Error uploading logo:', error);
        throw error;
    }
}

/**
 * Deletes a logo from Firebase Storage
 * @param logoUrl - The URL of the logo to delete
 */
export async function deleteLogo(logoUrl: string): Promise<void> {
    try {
        // Extract the path from the URL
        const url = new URL(logoUrl);
        const pathMatch = url.pathname.match(/\/o\/(.+)\?/);

        if (!pathMatch) {
            throw new Error('Invalid logo URL');
        }

        const path = decodeURIComponent(pathMatch[1]);
        const storageRef = ref(storage, path);

        // Delete the file
        await deleteObject(storageRef);
    } catch (error) {
        console.error('Error deleting logo:', error);
        throw error;
    }
}

/**
 * Creates a preview URL for a file
 * @param file - The file to create a preview for
 * @returns A blob URL for preview
 */
export function createPreviewUrl(file: File): string {
    return URL.createObjectURL(file);
}

/**
 * Revokes a preview URL to free up memory
 * @param url - The blob URL to revoke
 */
export function revokePreviewUrl(url: string): void {
    URL.revokeObjectURL(url);
}
