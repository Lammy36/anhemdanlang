/**
 * Convert PNG image file to map buffer format
 * @param {string} imagePath - Path to the PNG file
 * @returns {Promise<Buffer>} - Buffer containing color indices for map data
 */
export declare function imageToMap(imagePath: any): Promise<any>;
/**
 * Clear the image cache
 */
export declare function clearImageCache(): void;
/**
 * Get cache statistics
 * @returns {object}
 */
export declare function getCacheStats(): {
    size: number;
    paths: any[];
};
